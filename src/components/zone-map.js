import { useEffect, useRef, useState } from "react"
import { smoothstep, threshold } from "../lib/dither"
import { skyAt } from "./sky-glyph"
import { LAT_TOP, STEP, places, useShapes } from "./WorldMap"

/*
  The head of a time-zone tile: the world in ordered dither (as on the team
  map, dither-map.js), faint, with this zone picked out on it.

  The ground is the colour of the sky there at this hour. The map is drawn in
  the text's own colour.

  The zone is picked out by a spotlight: dots gather around the cities its
  people are in, each city a small solid square. The world keeps to the
  upper part of the head; the foot deepens to navy for the words.
*/
const CELL = 2

// Paint the countries onto a small canvas for the window of the world given,
// and read back which cells are land.
function rasterise(countries, cols, rows, view) {
  const canvas = document.createElement("canvas")
  canvas.width = cols
  canvas.height = rows
  const context = canvas.getContext("2d", { willReadFrequently: true })
  const wide = view.lonRight - view.lonLeft
  const high = view.latTop - view.latBottom
  context.fillStyle = "rgb(255 0 0)"
  // The world wraps: it is drawn three times side by side, so a window that
  // crosses the date line is filled on both sides.
  ;[-360, 0, 360].forEach((turn) => {
    context.setTransform(
      (STEP * cols) / wide,
      0,
      0,
      (STEP * rows) / high,
      ((turn - 180 - view.lonLeft) * cols) / wide,
      ((view.latTop - LAT_TOP) * rows) / high
    )
    countries.forEach((country) => context.fill(new Path2D(country.d)))
  })
  const { data } = context.getImageData(0, 0, cols, rows)
  const kind = new Uint8Array(cols * rows)
  for (let cell = 0; cell < cols * rows; cell += 1) {
    kind[cell] = data[cell * 4] > 127 && data[cell * 4 + 3] > 127 ? 1 : 0
  }
  return kind
}

function paintZone(canvas, { countries, cities, width, height }) {
  const context = canvas.getContext ? canvas.getContext("2d") : null
  if (!context || width === 0 || height === 0 || countries.length === 0 || typeof Path2D === "undefined") return
  const cols = Math.ceil(width / CELL)
  const rows = Math.ceil(height / CELL)
  canvas.width = cols
  canvas.height = rows

  // The world fills the upper part; the foot, below the inhabited world, is
  // left to the words.
  const lon = 0
  const view = { lonLeft: -180, lonRight: 180, latTop: 76, latBottom: -92 }
  const kind = rasterise(countries, cols, rows, view)
  const at = (place) => [
    ((((((place[0] - lon + 180) % 360) + 360) % 360) - 180 + lon - view.lonLeft) / (view.lonRight - view.lonLeft)) * cols,
    ((view.latTop - place[1]) / (view.latTop - view.latBottom)) * rows,
  ]
  const marks = cities.map(at)

  // No Antarctica: nothing is drawn south of 57°S.
  const southEdge = ((view.latTop + 57) / (view.latTop - view.latBottom)) * rows
  const [r, g, b] = getComputedStyle(canvas).color.match(/[\d.]+/g).map(Number)
  const image = context.createImageData(cols, rows)
  for (let y = 0; y < rows; y += 1) {
    // The map thins toward the foot, under the words.
    const fade = 1 - 0.35 * smoothstep(0.5, 0.85, y / rows)
    for (let x = 0; x < cols; x += 1) {
      const cell = y * cols + x
      const land = kind[cell] > 0 && y < southEdge
      const near = Math.min(...marks.map(([mx, my]) => Math.hypot(x + 0.5 - mx, y + 0.5 - my)))
      const pool = smoothstep(26, 2, near)
      const density = land ? 0.26 + 0.7 * pool : 0.3 * pool * pool
      const lit = density > threshold(x, y)
      let alpha = (lit ? 0.4 + 0.5 * pool : land ? 0.06 : 0) * fade
      // The cities themselves: a small solid square each.
      if (marks.some(([mx, my]) => Math.abs(x + 0.5 - mx) < 1.5 && Math.abs(y + 0.5 - my) < 1.5)) alpha = 1
      if (alpha <= 0) continue
      image.data[cell * 4] = r
      image.data[cell * 4 + 1] = g
      image.data[cell * 4 + 2] = b
      image.data[cell * 4 + 3] = Math.round(alpha * 255)
    }
  }
  context.putImageData(image, 0, 0)
}

// `timezones` are the IANA zones of the people in the tile.
export function ZoneMap({ minutes, timezones, className }) {
  const canvasRef = useRef(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const { shapes } = useShapes()
  const zoneKey = [...new Set(timezones)].sort().join("|")

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || typeof ResizeObserver === "undefined") return undefined
    const observer = new ResizeObserver(([entry]) =>
      setSize({ width: Math.round(entry.contentRect.width), height: Math.round(entry.contentRect.height) })
    )
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const known = zoneKey.split("|").map((zone) => places[zone]).filter(Boolean)
    if (!canvasRef.current || known.length === 0) return
    paintZone(canvasRef.current, {
      countries: shapes.countries,
      cities: known.map((place) => place.coordinates),
      ...size,
    })
  }, [shapes, zoneKey, size])

  const sky = skyAt(((minutes % 1440) + 1440) % 1440)
  const base = `color-mix(in oklab, ${sky.top} 72%, ${sky.bottom})`
  return (
    <div
      aria-hidden="true"
      className={className}
      style={{
        backgroundImage: `linear-gradient(color-mix(in oklab, ${base} 80%, #081428), color-mix(in oklab, ${base} 38%, #081428))`,
      }}
    >
      <canvas ref={canvasRef} className="block h-full w-full" style={{ imageRendering: "pixelated" }} />
      {/* A dark foot for the words: the ground deepens to navy under them. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[58%] bg-gradient-to-t from-[#081428]/90 via-[#081428]/55 to-transparent" />
    </div>
  )
}
