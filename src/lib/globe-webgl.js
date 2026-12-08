import { FRAGMENT, VERTEX, uniformsFor } from "./globe"

// The globe on the graphics card, with no library. One triangle covers the canvas and the
// fragment shader in globe.js draws the globe on the graphics card.
export function create({ canvas, land, bayer }) {
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false })
  if (!gl) throw new Error("WebGL is not available")

  const compile = (type, source) => {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader))
    return shader
  }
  const program = gl.createProgram()
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX))
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT))
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)

  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const position = gl.getAttribLocation(program, "position")
  gl.enableVertexAttribArray(position)
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)

  const texture = (unit, source, filter) => {
    const made = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, made)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT)
    return made
  }
  const textures = [texture(0, land, gl.LINEAR), texture(1, bayer, gl.NEAREST)]
  gl.uniform1i(gl.getUniformLocation(program, "uLand"), 0)
  gl.uniform1i(gl.getUniformLocation(program, "uBayer"), 1)

  const places = {}
  const at = (name) => places[name] || (places[name] = gl.getUniformLocation(program, name))

  return {
    draw(frame) {
      gl.viewport(0, 0, canvas.width, canvas.height)
      Object.entries(uniformsFor(frame)).forEach(([name, value]) => {
        if (typeof value === "number") gl.uniform1f(at(name), value)
        else if (value.length === 2) gl.uniform2fv(at(name), value)
        else gl.uniform3fv(at(name), value)
      })
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    dispose() {
      textures.forEach((made) => gl.deleteTexture(made))
      gl.deleteBuffer(buffer)
      gl.deleteProgram(program)
    },
  }
}
