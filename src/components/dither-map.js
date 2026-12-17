import { useEffect, useRef } from "react"
import { prefersStill, smoothstep, threshold } from "../lib/dither"

/*
  The world as an ordered dither, lit as it is this minute.

  The map is painted on a small canvas, one pixel per cell, and scaled up with
  hard edges. Land is a soft tint with a pattern of dots over it; countries
  with teammates carry more dots, more solidly; open sea is left clean. There
  is one neutral colour, the theme's own foreground, so nothing here has a
  colour that means anything.

  Day and night are the same trick: the sun's height over each cell shades it,
  and a thin band of dots traces the line where the sun sits on the horizon.
  On a light theme the ink is dark and night is the shaded side; on a dark
  theme the ink is light and day is the lit one. Toward its edges the whole
  map dissolves into the card.

  The map answers the pointer. A small pool of denser dots follows it, and
  when a pin is open the pool gathers on that city and one faint ring of dots
  travels outward from it.
*/

const RADIANS = Math.PI / 180
const REVEAL_MS = 700
const RING_MS = 900
const EASE = 0.2
// A density no land or sea reaches, marking a cell of the sun line.
const SUN_LINE = 9

// How much of each cell is land, and how much of it belongs to a country with
// teammates, each from 0 to 1. Drawn at twice the size, softened and averaged
// down, so a coast is a gradient a few cells wide.
function landCover(countries, cols, rows, unitsWide, unitsHigh) {
  const large = document.createElement("canvas")
  large.width = cols * 2
  large.height = rows * 2
  const pen = large.getContext("2d")
  if ("filter" in pen) pen.filter = "blur(1.6px)"
  pen.scale(large.width / unitsWide, large.height / unitsHigh)
  countries.forEach((country) => {
    pen.fillStyle = country.team ? "rgb(255 255 0)" : "rgb(255 0 0)"
    pen.fill(new Path2D(country.d))
  })
  const canvas = document.createElement("canvas")
  canvas.width = cols
  canvas.height = rows
  const context = canvas.getContext("2d", { willReadFrequently: true })
  context.imageSmoothingQuality = "high"
  context.drawImage(large, 0, 0, cols, rows)
  const { data } = context.getImageData(0, 0, cols, rows)
  const cover = new Float32Array(cols * rows)
  const team = new Float32Array(cols * rows)
  for (let cell = 0; cell < cols * rows; cell += 1) {
    cover[cell] = data[cell * 4 + 3] / 255
    team[cell] = data[cell * 4 + 1] / 255
  }
  return { cover, team }
}

// The theme's dither colour as red, green and blue, and whether the theme is dark.
function readInk() {
  const root = document.documentElement
  const probe = document.createElement("canvas")
  probe.width = 1
  probe.height = 1
  const context = probe.getContext("2d", { willReadFrequently: true })
  context.fillStyle = `hsl(${getComputedStyle(root).getPropertyValue("--dither").trim().replace(/ /g, ", ")})`
  context.fillRect(0, 0, 1, 1)
  const [r, g, b] = context.getImageData(0, 0, 1, 1).data
  return { r, g, b, dark: root.classList.contains("dark") }
}

// What does not change from frame to frame: each cell's own density and the
// faint tint it carries where no dot falls.
function buildScene({ countries, cols, rows, unitsWide, unitsHigh, sun, latTop, latBottom }) {
  const ink = readInk()
  const { cover, team } = landCover(countries, cols, rows, unitsWide, unitsHigh)
  const density = new Float32Array(cols * rows)
  const tint = new Float32Array(cols * rows)
  // How strongly a cell's ink shows, falling to nothing at the card's edge.
  const fade = new Float32Array(cols * rows)
  const sunLat = sun[1] * RADIANS
  // The sun's height over every cell, in degrees.
  const heights = new Float32Array(cols * rows)
  for (let y = 0; y < rows; y += 1) {
    const lat = (latTop - ((y + 0.5) / rows) * (latTop - latBottom)) * RADIANS
    for (let x = 0; x < cols; x += 1) {
      const lon = (((x + 0.5) / cols) * 360 - 180 - sun[0]) * RADIANS
      heights[y * cols + x] = Math.asin(Math.sin(lat) * Math.sin(sunLat) + Math.cos(lat) * Math.cos(sunLat) * Math.cos(lon)) / RADIANS
    }
  }
  // The line between day and night, one cell wide and evenly dotted. Where it
  // runs steeply it is found row by row, where it runs flat column by column,
  // and every other row (or column) carries a dot, so the spacing is even
  // whichever way the line leans.
  const line = new Uint8Array(cols * rows)
  for (let y = 0; y < rows - 1; y += 1) {
    for (let x = 0; x < cols - 1; x += 1) {
      const cell = y * cols + x
      const across = heights[cell + 1] - heights[cell]
      const down = heights[cell + cols] - heights[cell]
      const steep = Math.abs(across) >= Math.abs(down)
      const crossesAcross = heights[cell] >= 0 !== heights[cell + 1] >= 0
      const crossesDown = heights[cell] >= 0 !== heights[cell + cols] >= 0
      if (steep ? crossesAcross && (y & 1) === 0 : crossesDown && (x & 1) === 0) line[cell] = 1
    }
  }
  for (let y = 0; y < rows; y += 1) {
    const lat = (latTop - ((y + 0.5) / rows) * (latTop - latBottom)) * RADIANS
    // The map dissolves toward its edges instead of being cut by the frame.
    // A short soft fade (about 14px top and bottom, 22px at the sides): the map
    // runs close to the card's border and melts into it over the last few cells.
    const edgeY = smoothstep(0, 9, Math.min(y, rows - 1 - y) + 0.5)
    for (let x = 0; x < cols; x += 1) {
      const height = heights[y * cols + x]
      const night = 1 - smoothstep(-14, 8, height)
      // How much the ink has to say here: shade on a light theme, light on a dark one.
      const shade = ink.dark ? 1 - night : night
      const edge = edgeY * smoothstep(0, 15, Math.min(x, cols - 1 - x) + 0.5)
      const cell = y * cols + x
      const land = cover[cell]
      const ours = team[cell]
      // Land carries the light: a country with teammates most of all.
      const ground = land * (0.24 + 0.3 * shade) * (1 - ours) + land * ours * (0.62 + 0.3 * shade)
      // A shoreline gathers a few more dots, so coasts read as drawn lines.
      const shore = 0.2 * 4 * land * (1 - land)
      // The sea is clear but for a breath of dots on the side the ink speaks for.
      const sea = 0.085 * shade * (1 - land)
      // The land thins out toward the edge as dither; the sparse dots of the sea
      // keep their places and only grow fainter, or they would stop at a line.
      density[cell] = Math.max((ground + shore) * edge, sea)
      tint[cell] = land * (0.05 + 0.04 * shade)
      tint[cell] *= edge
      fade[cell] = edge
      // A dot of the sun line: inked over sea and thin land, and left as a gap
      // in dense land, where one more dot would not show.
      if (line[cell]) {
        density[cell] = density[cell] > 0.5 ? 0 : SUN_LINE
        tint[cell] = 0
      }
    }
  }
  return { ink, cols, rows, density, tint, fade }
}

// One frame. `pool` is the patch of denser dots ({ x, y, radius, strength } in
// cells), `ring` the wave leaving an opened pin ({ x, y, progress }).
function paint(context, scene, { reveal, pool, ring }) {
  const { ink, cols, rows, density, tint, fade } = scene
  const image = context.createImageData(cols, rows)
  const ringRadius = ring ? 12 + ring.progress * 68 : 0
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      // Not yet reached by the opening sweep, which has a soft leading edge.
      const arrived = reveal >= 1 ? 1 : Math.max(0, Math.min(1, (reveal * 1.15 - x / cols) * 8))
      if (arrived === 0) continue
      const cell = y * cols + x
      let amount = density[cell]
      if (pool.strength > 0.01) {
        const distance = Math.hypot(x - pool.x, y - pool.y)
        if (distance < pool.radius) amount += 0.36 * pool.strength * smoothstep(pool.radius, 0, distance)
      }
      if (ring) {
        const off = Math.abs(Math.hypot(x - ring.x, y - ring.y) - ringRadius)
        if (off < 2.5) amount += 0.13 * (1 - ring.progress) * (1 - off / 2.5)
      }
      amount *= arrived
      const at = cell * 4
      // A cell of the sun line is always inked, at one even strength.
      const ruled = density[cell] === SUN_LINE
      const lit = ruled || amount > threshold(x, y)
      const alpha = ruled ? 0.5 * fade[cell] * arrived : lit ? (0.24 + 0.62 * Math.min(1, amount)) * fade[cell] : tint[cell] * arrived
      if (alpha <= 0) continue
      image.data[at] = ink.r
      image.data[at + 1] = ink.g
      image.data[at + 2] = ink.b
      image.data[at + 3] = Math.round(alpha * 255)
    }
  }
  context.putImageData(image, 0, 0)
}

// `countries` are path strings in a unitsWide × unitsHigh box; `sun` is
// [longitude, latitude] of the point the sun is directly over. `focus` is the
// open pin's city as fractions of the map ({ key, x, y }) or null. `pointer`
// is a ref the parent keeps up to date: { x, y, inside } as fractions, and it
// calls `pointer.current.wake()` when that changes.
export function DitherMap({ countries, sun, width, unitsWide, unitsHigh, latTop, latBottom, label, focus, pointer }) {
  const canvasRef = useRef(null)
  const revealed = useRef(false)
  const focusRef = useRef(focus)
  const live = useRef({ wake: () => {}, ring: null })
  focusRef.current = focus

  // Fine cells, as on the globe: 1.5px on a wide map, 1px on a phone.
  const cell = width >= 640 ? 1.5 : 1
  const cols = Math.max(1, Math.floor(width / cell))
  const rows = Math.max(1, Math.round((cols * unitsHigh) / unitsWide))

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas && canvas.getContext ? canvas.getContext("2d") : null
    if (!context || typeof Path2D === "undefined" || width === 0) return undefined
    canvas.width = cols
    canvas.height = rows
    const build = () => buildScene({ countries, cols, rows, unitsWide, unitsHigh, sun, latTop, latBottom })
    let scene = build()
    const still = prefersStill()
    const pool = { x: cols / 2, y: rows / 2, radius: 18, strength: 0 }
    // The first time, the map sweeps in from the west; after that it repaints
    // in place (a new minute, a resize, a theme change).
    let revealStart = revealed.current || still ? null : performance.now()
    revealed.current = true
    let frame = 0

    const tick = (time) => {
      frame = 0
      const reveal = revealStart === null ? 1 : Math.min(1, (time - revealStart) / REVEAL_MS)
      if (reveal >= 1) revealStart = null

      // Where the pool wants to be: on the open pin's city, else under the pointer.
      const pin = focusRef.current
      const at = pointer && pointer.current
      const target = still ? null : pin ? { x: pin.x, y: pin.y, radius: 30 } : at && at.inside ? { x: at.x, y: at.y, radius: 16 } : null
      if (target) {
        const fresh = pool.strength < 0.02
        pool.x = fresh ? target.x * cols : pool.x + (target.x * cols - pool.x) * EASE
        pool.y = fresh ? target.y * rows : pool.y + (target.y * rows - pool.y) * EASE
        pool.radius += (target.radius - pool.radius) * EASE
      }
      pool.strength += ((target ? 1 : 0) - pool.strength) * EASE

      let ring = live.current.ring
      if (ring) {
        const progress = (time - ring.start) / RING_MS
        ring = progress >= 1 ? null : { x: ring.x * cols, y: ring.y * rows, progress: 1 - (1 - progress) ** 3 }
        if (!ring) live.current.ring = null
      }

      const eased = reveal < 0.5 ? 4 * reveal ** 3 : 1 - (-2 * reveal + 2) ** 3 / 2
      paint(context, scene, { reveal: eased, pool, ring })

      const moving =
        target && (Math.abs(target.x * cols - pool.x) > 0.05 || Math.abs(target.y * rows - pool.y) > 0.05 || Math.abs(target.radius - pool.radius) > 0.05)
      const settling = Math.abs((target ? 1 : 0) - pool.strength) > 0.004
      if (revealStart !== null || ring || moving || settling) frame = requestAnimationFrame(tick)
    }
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(tick)
    }
    live.current.wake = wake
    if (pointer && pointer.current) pointer.current.wake = wake
    wake()

    const observer = new MutationObserver(() => {
      scene = build()
      wake()
    })
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] })
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      live.current.wake = () => {}
      if (pointer && pointer.current) pointer.current.wake = null
    }
  }, [countries, sun, width, cols, rows, unitsWide, unitsHigh, latTop, latBottom, pointer])

  // Opening a pin sends one ring out from its city.
  const focusKey = focus ? focus.key : null
  useEffect(() => {
    const pin = focusRef.current
    if (pin && !prefersStill()) live.current.ring = { x: pin.x, y: pin.y, start: performance.now() }
    live.current.wake()
  }, [focusKey])

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={label}
      className="block h-full w-full"
      style={{ imageRendering: "pixelated" }}
    />
  )
}
