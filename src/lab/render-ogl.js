import { Mesh, Program, Renderer, Texture, Triangle } from "ogl"
import { FRAGMENT, VERTEX, uniformsFor } from "../lib/globe"

// LAB 3: the same shader through OGL, a small WebGL library that manages the
// program, the textures and the state.
export function create({ canvas, cells, land, bayer }) {
  // OGL sizes the element as well as its bitmap; the page decides the element's size.
  const { width, height } = canvas.style
  const renderer = new Renderer({ canvas, width: cells, height: cells, dpr: 1, alpha: true, premultipliedAlpha: true, antialias: false })
  Object.assign(canvas.style, { width, height })
  const { gl } = renderer
  const picture = (image, filter) => {
    const made = new Texture(gl, { image, generateMipmaps: false, flipY: false, minFilter: filter, magFilter: filter, wrapS: gl.REPEAT, wrapT: gl.REPEAT })
    return made
  }
  const uniforms = { uLand: { value: picture(land, gl.LINEAR) }, uBayer: { value: picture(bayer, gl.NEAREST) } }
  const program = new Program(gl, { vertex: VERTEX, fragment: FRAGMENT, uniforms, transparent: false, depthTest: false })
  const mesh = new Mesh(gl, { geometry: new Triangle(gl), program })

  return {
    draw(frame) {
      Object.entries(uniformsFor(frame)).forEach(([name, value]) => {
        if (uniforms[name]) uniforms[name].value = value
        else uniforms[name] = { value }
      })
      renderer.render({ scene: mesh })
    },
    dispose() {
      program.remove()
      mesh.geometry.remove()
    },
  }
}
