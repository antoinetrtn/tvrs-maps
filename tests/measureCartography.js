// Runs in Chromium on an isolated canvas. Integrate the antialiased coverage
// perpendicular to a real river, in CSS pixels, independent of terrain colour.
export async function measureCartography() {
  const { ensureRiverAtlas, riverUniforms, RIVER_PAINT } =
    await import("/src/globe/render/riverAtlas.js");
  await ensureRiverAtlas();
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
      // Keep the 0.16-degree cross section fixed at every resolution.
      float pixel=gl_FragCoord.x-8.+gl_FragCoord.y/16.-0.5;
      vec2 transect=(center+n*pixel*0.01)/vec2(360.,180.)+0.5;
      float river=riverCoverage(transect,detail);
      // Integrate an entire cell, including the space between dots.
      vec2 offset=gl_FragCoord.xy/16.0-0.5;
      float lamp=lampIntensity(offset,detail,1.0);
      float unlit=lampIntensity(offset,detail,0.0);
      result=vec4(river,lamp,0.,unlit);
    }`
  );
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const uniform = (name) => gl.getUniformLocation(program, name);
  function bind(name, unit, internal, format, filter) {
    const { width, height, data } = riverUniforms[name].value.image;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.uniform1i(uniform(name), unit);
    for (const param of [gl.TEXTURE_MAG_FILTER, gl.TEXTURE_MIN_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, param, filter);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, width, height, 0, format, gl.UNSIGNED_BYTE, data);
  }
  bind("uRiverIndex", 0, gl.RG8, gl.RG, gl.NEAREST);
  bind("uRiverInk", 1, gl.R8, gl.RED, gl.LINEAR);
  const result = [];
  const samples = new Uint8Array(16 * 16 * 4);
  for (const [name, x, y, dx, dy] of [
    ["Nil", 30.816173, 28.061591, -0.071, 0.062],
    ["Amazone", -64.596099, -3.387709, -0.064, 0.048],
    ["Seine", 3.293875, 48.431708, -0.113, -0.015],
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
          riverPeak = 0;
        for (let i = 0; i < samples.length; i += 4) {
          light += samples[i + 1];
          unlit += samples[i + 3];
          peak = Math.max(peak, samples[i + 1]);
          ink += samples[i];
          riverPeak = Math.max(riverPeak, samples[i]);
        }
        result.push({
          name,
          zoom,
          dpr,
          // Equivalent full-ink width on the lit home terrain.
          width: (ink * 0.16 * zoom * RIVER_PAINT.opacity * RIVER_PAINT.home) / (255 * 256),
          peak: peak / 255,
          light: light / (255 * 256),
          unlit: unlit / (255 * 256),
          riverPeak: riverPeak / 255,
        });
      }
    }
  }
  return result;
}

// Compare the same geographic window in the final composite. A peak-only
// test misses the dark gaps that open up as individual lamps resolve.
export async function parisWindow(page, altitude) {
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
