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
  canvas.height = 4;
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
      vec2 degrees=center+(n*(gl_FragCoord.x-8.)+tangent*(gl_FragCoord.y-2.))/scale;
      float river=riverCoverage(degrees/vec2(360.,180.)+0.5);
      result=vec4(river,lampIntensity(1.,10./scale),0.,1.);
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
  const samples = new Uint8Array(16 * 4 * 4);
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
        gl.readPixels(0, 0, 16, 4, gl.RGBA, gl.UNSIGNED_BYTE, samples);
        let ink = 0;
        for (let i = 0; i < samples.length; i += 4) ink += samples[i];
        result.push({ name, zoom, dpr, width: ink / (255 * 4 * dpr), peak: samples[1] / 255 });
      }
    }
  }
  return result;
}
