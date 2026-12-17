import { useEffect, useRef } from "react"
import { threshold } from "../lib/dither"
import { skyGround } from "../lib/sky"
import { cn } from "../lib/utils"

/*
  The viewer's city as its short code ("BER", "NY"), set in ordered dither on
  the colour of the sky there at this hour: the same ground and the same dots
  as the head of a time-zone tile (zone-map.js).

  The letters are the page's own typeface, drawn small and read back one cell
  per pixel: solid at the cap line, breaking into dots toward the baseline,
  with a cast copy in sparse dots behind them. Decoration: the place is in text beside it.

  Like the app's ink pills, the tile is the inverse of the page: a deep ground
  with white letters on the light theme, a pale ground with black letters on
  the dark one.
*/
const CELL = 1

function paintCode(canvas, code, size) {
  // jsdom has no canvas to paint on.
  if (!code || /jsdom/.test(navigator.userAgent)) return
  const context = canvas.getContext("2d")
  if (!context) return
  const cells = Math.round(size / CELL)
  canvas.width = cells
  canvas.height = cells

  // The letters as a mask, as large as the tile allows.
  const mask = document.createElement("canvas")
  mask.width = cells
  mask.height = cells
  const pen = mask.getContext("2d", { willReadFrequently: true })
  const family = getComputedStyle(canvas).fontFamily
  const room = cells - 14
  let height = cells
  pen.font = `900 ${height}px ${family}`
  height = Math.floor((height * room) / pen.measureText(code).width)
  pen.font = `900 ${height}px ${family}`
  pen.textAlign = "center"
  pen.textBaseline = "alphabetic"
  const rise = pen.measureText(code).actualBoundingBoxAscent || height * 0.72
  const baseline = Math.round((cells + rise) / 2) - 1
  pen.fillText(code, cells / 2 - 1, baseline)
  const letters = pen.getImageData(0, 0, cells, cells).data
  const inked = (x, y) => x >= 0 && y >= 0 && x < cells && y < cells && letters[(y * cells + x) * 4 + 3] > 110

  const image = context.createImageData(cells, cells)
  const top = baseline - rise
  for (let y = 0; y < cells; y += 1) {
    for (let x = 0; x < cells; x += 1) {
      const at = (y * cells + x) * 4
      let alpha = 0
      if (inked(x, y)) {
        // Solid at the cap line, breaking into dots toward the baseline.
        const down = Math.max(0, Math.min(1, (y - top) / rise))
        alpha = 1.25 - 0.7 * down > threshold(x, y) ? 250 : 0
      } else if (inked(x - 3, y - 3) && threshold(x, y) < 0.4) {
        // A cast copy of the letters, two cells down and right, in sparse dots.
        alpha = 80
      }
      if (!alpha) continue
      image.data[at] = 255
      image.data[at + 1] = 255
      image.data[at + 2] = 255
      image.data[at + 3] = alpha
    }
  }
  context.putImageData(image, 0, 0)
}

// `minutes` is the viewer's minute of the day; `size` the tile's side in px.
export function CityCode({ code, minutes, size = 72, className }) {
  const canvasRef = useRef(null)
  useEffect(() => {
    if (canvasRef.current) paintCode(canvasRef.current, code, size)
  }, [code, size])

  return (
    <div
      aria-hidden="true"
      className={cn(
        "sky-ground shrink-0 overflow-hidden rounded-[8px] [background-image:var(--deep)] dark:[background-image:var(--pale)]",
        className
      )}
      style={{ width: size, height: size, "--deep": skyGround(minutes), "--pale": skyGround(minutes, true) }}
    >
      <canvas ref={canvasRef} className="block h-full w-full dark:brightness-0" style={{ imageRendering: "pixelated" }} />
    </div>
  )
}
