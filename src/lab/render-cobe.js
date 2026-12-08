import createGlobe from "cobe"
import { threshold } from "../lib/dither"
import { RADIANS } from "../lib/globe"

/*
  LAB 5: cobe, a small ready-made dotted globe. It draws its own globe (its
  own map, light and dots) on a hidden canvas; each frame that picture is
  shrunk to the cell grid and put through the app's Bayer dither. It shows
  what "a finished globe library plus our dither on top" looks like.
*/
export function create({ canvas, cells, here }) {
  const side = cells * 3
  const source = document.createElement("canvas")
  source.width = side
  source.height = side
  Object.assign(source.style, { position: "absolute", width: `${side}px`, height: `${side}px`, opacity: 0, pointerEvents: "none", left: "-9999px" })
  canvas.parentNode.appendChild(source)
  const globe = createGlobe(source, {
    devicePixelRatio: 1,
    width: side,
    height: side,
    phi: 0,
    theta: 0,
    dark: 1,
    diffuse: 1.6,
    scale: 0.92,
    mapSamples: 14000,
    mapBrightness: 7,
    baseColor: [0.75, 0.75, 0.75],
    markerColor: [1, 0, 0],
    glowColor: [0, 0, 0],
    markers: here ? [{ location: [here[1], here[0]], size: 0.085 }] : [],
    context: { preserveDrawingBuffer: true },
  })
  const context = canvas.getContext("2d", { willReadFrequently: true })

  return {
    draw(frame) {
      globe.update({ phi: 1.5 * Math.PI - frame.facing * RADIANS, theta: frame.tilt })
      context.clearRect(0, 0, cells, cells)
      context.drawImage(source, 0, 0, cells, cells)
      const image = context.getImageData(0, 0, cells, cells)
      const { data } = image
      for (let y = 0; y < cells; y += 1) {
        for (let x = 0; x < cells; x += 1) {
          const at = (y * cells + x) * 4
          const [r, g, b] = [data[at], data[at + 1], data[at + 2]]
          if (r > 150 && g < 90 && b < 90) {
            // Its marker, in our vermilion.
            data[at] = frame.mark[0]
            data[at + 1] = frame.mark[1]
            data[at + 2] = frame.mark[2]
            data[at + 3] = 255
            continue
          }
          const tone = (0.299 * r + 0.587 * g + 0.114 * b) / 255
          const inked = tone * 1.15 > threshold(x, y)
          data[at] = frame.ink[0]
          data[at + 1] = frame.ink[1]
          data[at + 2] = frame.ink[2]
          data[at + 3] = inked ? Math.round(255 * Math.min(1, 0.45 + tone * 0.6)) : 0
        }
      }
      context.putImageData(image, 0, 0)
    },
    dispose() {
      globe.destroy()
      source.remove()
    },
  }
}
