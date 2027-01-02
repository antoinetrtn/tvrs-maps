// Runs in Chromium on an isolated canvas. Integrate the antialiased coverage
// perpendicular to a real river, in CSS pixels, independent of terrain colour.
export async function measureCartography() {
  const { getRiverSegments } = await import("/src/globe/render/riverSegments.js");
  const { RIVER_DECLARATIONS } = await import("/src/globe/render/riverShader.js");
  const { setSelectionOutlineDpr, selectionOutlinePx } =
    await import("/src/globe/render/selectionOutline.js");
  const { LAMP_GLSL } = await import("/src/globe/render/regionalShader.js");
  const canvas = document.createElement("canvas");
  canvas.width = 16;
  canvas.height = 16;
  const gl = canvas.getContext("webgl2");
  const program = gl.createProgram();
  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, "#version 300 es\nprecision highp float;\n" + source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  compile(
    gl.VERTEX_SHADER,
    `void main(){
    gl_Position=vec4(gl_VertexID==1?3.0:-1.0,gl_VertexID==2?3.0:-1.0,0.,1.);
  }`
  );
  compile(
    gl.FRAGMENT_SHADER,
    `
    #define texture2D texture
    ${RIVER_DECLARATIONS}
    ${LAMP_GLSL}
    uniform vec2 center, tangent;
    uniform float scale;
    out vec4 result;
    void main(){
      vec2 n=vec2(-tangent.y,tangent.x);
      vec2 degrees=center+(n*(gl_FragCoord.x-8.)+tangent*(gl_FragCoord.y-8.))/scale;
      vec2 uv=degrees/vec2(360.,180.)+0.5;
      float detail=mapDetail(uv);
      float river=riverCoverage(uv,detail);
      // Integrate an entire cell, including the space between dots.
      vec2 offset=gl_FragCoord.xy/16.0-0.5;
      float lamp=lampIntensity(offset,detail,1.0);
      float unlit=lampIntensity(offset,detail,0.0);
      vec3 water=nightRiver(vec3(0.35),river*0.82,detail);
      result=vec4(river,lamp,water.b-water.r,unlit);
    }`
  );
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const { width, height, data } = getRiverSegments().image;
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const param of [gl.TEXTURE_MAG_FILTER, gl.TEXTURE_MIN_FILTER])
    gl.texParameteri(gl.TEXTURE_2D, param, gl.NEAREST);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  const uniform = (name) => gl.getUniformLocation(program, name);
  const result = [];
  const samples = new Uint8Array(16 * 16 * 4);
  for (const [name, x, y, dx, dy] of [
    ["Nil", 32, 26.6, -1.8, 5],
    ["Amazone", -65, -3.4, 10, 0.6],
    ["Seine", 0.9, 49.35, -1.4, 0.3],
  ]) {
    const length = Math.hypot(dx, dy);
    gl.uniform2f(uniform("center"), x, y);
    gl.uniform2f(uniform("tangent"), dx / length, dy / length);
    for (const dpr of [1, 2]) {
      setSelectionOutlineDpr(dpr);
      gl.uniform1f(uniform("uSurfaceOutlinePx"), selectionOutlinePx.value);
      for (const zoom of [6, 14, 30, 65, 125]) {
        gl.uniform1f(uniform("scale"), zoom * dpr);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.readPixels(0, 0, 16, 16, gl.RGBA, gl.UNSIGNED_BYTE, samples);
        let ink = 0,
          light = 0,
          unlit = 0,
          peak = 0,
          contrast = 0;
        for (let i = 0; i < samples.length; i += 4) {
          light += samples[i + 1];
          unlit += samples[i + 3];
          peak = Math.max(peak, samples[i + 1]);
          // Only the central four rows intersect the reference stretch at all scales.
          const row = Math.floor(i / 64);
          if (row >= 6 && row < 10) {
            ink += samples[i];
            contrast += samples[i + 2];
          }
        }
        result.push({
          name,
          zoom,
          dpr,
          width: ink / (255 * 4 * dpr),
          peak: peak / 255,
          light: light / (255 * 256),
          unlit: unlit / (255 * 256),
          contrast: contrast / ink,
        });
      }
    }
  }
  return result;
}

// Compare the same geographic window in the final composite. A peak-only
// test misses the dark gaps that open up as individual lamps resolve.
export async function parisAtNight(page, altitude) {
  const clip = await page.evaluate(async (zoom) => {
    const globe = window.__TVRS_GLOBE_EL__;
    const lat = 48.8566,
      lng = 2.3522;
    globe.controls().autoRotate = false;
    globe.pointOfView({ lat, lng, altitude: zoom }, 0);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const bounds = globe.renderer().domElement.getBoundingClientRect();
    const nw = globe.getScreenCoords(lat + 0.35, lng - 0.5, 0.001);
    const se = globe.getScreenCoords(lat - 0.35, lng + 0.5, 0.001);
    return {
      x: Math.round(nw.x + bounds.left),
      y: Math.round(nw.y + bounds.top),
      width: Math.round(se.x - nw.x),
      height: Math.round(se.y - nw.y),
    };
  }, altitude);
  const png = await page.screenshot({ clip, scale: "css" });
  return page.evaluate(
    async (src) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(image, 0, 0);
      const pixels = ctx.getImageData(0, 0, image.width, image.height).data;
      let light = 0;
      const blues = [];
      for (let i = 0; i < pixels.length; i += 4) {
        light += 0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2];
        blues.push(pixels[i + 2] - pixels[i]);
      }
      blues.sort((a, b) => a - b);
      return { light: light / blues.length, blue: blues[Math.floor(blues.length * 0.99)] };
    },
    "data:image/png;base64," + png.toString("base64")
  );
}
