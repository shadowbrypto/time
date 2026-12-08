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

// Which cells are land, and which belong to a country with teammates.
function landMasks(countries, cols, rows, unitsWide, unitsHigh) {
  const canvas = document.createElement("canvas")
  canvas.width = cols
  canvas.height = rows
  const context = canvas.getContext("2d", { willReadFrequently: true })
  context.scale(cols / unitsWide, rows / unitsHigh)
  countries.forEach((country) => {
    context.fillStyle = country.team ? "rgb(255 255 0)" : "rgb(255 0 0)"
    context.fill(new Path2D(country.d))
  })
  const { data } = context.getImageData(0, 0, cols, rows)
  const kind = new Uint8Array(cols * rows)
  for (let cell = 0; cell < cols * rows; cell += 1) {
    const land = data[cell * 4] > 127 && data[cell * 4 + 3] > 127
    kind[cell] = land ? (data[cell * 4 + 1] > 127 ? 2 : 1) : 0
  }
  return kind
}

// The theme's foreground as red, green and blue, and whether the theme is dark.
function readInk() {
  const root = document.documentElement
  const probe = document.createElement("canvas")
  probe.width = 1
  probe.height = 1
  const context = probe.getContext("2d", { willReadFrequently: true })
  context.fillStyle = `hsl(${getComputedStyle(root).getPropertyValue("--foreground").trim().replace(/ /g, ", ")})`
  context.fillRect(0, 0, 1, 1)
  const [r, g, b] = context.getImageData(0, 0, 1, 1).data
  return { r, g, b, dark: root.classList.contains("dark") }
}

// What does not change from frame to frame: each cell's own density and the
// faint tint it carries where no dot falls.
function buildScene({ countries, cols, rows, unitsWide, unitsHigh, sun, latTop, latBottom }) {
  const ink = readInk()
  const kind = landMasks(countries, cols, rows, unitsWide, unitsHigh)
  const density = new Float32Array(cols * rows)
  const tint = new Float32Array(cols * rows)
  const sunLat = sun[1] * RADIANS
  for (let y = 0; y < rows; y += 1) {
    const lat = (latTop - ((y + 0.5) / rows) * (latTop - latBottom)) * RADIANS
    // The map dissolves toward its edges instead of being cut by the frame.
    const edgeY = smoothstep(0, 7, Math.min(y, rows - 1 - y) + 0.5)
    for (let x = 0; x < cols; x += 1) {
      const lon = (((x + 0.5) / cols) * 360 - 180 - sun[0]) * RADIANS
      const height = Math.asin(Math.sin(lat) * Math.sin(sunLat) + Math.cos(lat) * Math.cos(sunLat) * Math.cos(lon)) / RADIANS
      const night = 1 - smoothstep(-14, 8, height)
      // How much the ink has to say here: shade on a light theme, light on a dark one.
      const shade = ink.dark ? 1 - night : night
      const edge = edgeY * smoothstep(0, 12, Math.min(x, cols - 1 - x) + 0.5)
      const cell = y * cols + x
      if (kind[cell] === 2) {
        density[cell] = 0.62 + 0.2 * shade
        tint[cell] = 0.1 + 0.05 * shade
      } else if (kind[cell] === 1) {
        density[cell] = 0.24 + 0.2 * shade
        tint[cell] = 0.07 + 0.05 * shade
      } else {
        tint[cell] = 0.07 * shade
      }
      // The line between day and night: a thin band of dots where the sun
      // sits on the horizon, across land and sea alike.
      const horizon = Math.max(0, 1 - Math.abs(height) / 1.4)
      density[cell] = Math.max(density[cell], 0.4 * horizon) + (kind[cell] ? 0.18 * horizon : 0)
      density[cell] *= edge
      tint[cell] *= edge
    }
  }
  return { ink, cols, rows, density, tint }
}

// One frame. `pool` is the patch of denser dots ({ x, y, radius, strength } in
// cells), `ring` the wave leaving an opened pin ({ x, y, progress }).
function paint(context, scene, { reveal, pool, ring }) {
  const { ink, cols, rows, density, tint } = scene
  const image = context.createImageData(cols, rows)
  const ringRadius = ring ? 6 + ring.progress * 34 : 0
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
        if (off < 1.5) amount += 0.13 * (1 - ring.progress) * (1 - off / 1.5)
      }
      amount *= arrived
      const at = cell * 4
      const lit = amount > threshold(x, y)
      const alpha = lit ? 0.14 + 0.5 * Math.min(1, amount) : tint[cell] * arrived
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

  // A cell is 3px on a wide map and 2px on a phone, so continents keep their shape.
  const cell = width >= 640 ? 3 : 2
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
    const pool = { x: cols / 2, y: rows / 2, radius: 9, strength: 0 }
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
      const target = still ? null : pin ? { x: pin.x, y: pin.y, radius: 15 } : at && at.inside ? { x: at.x, y: at.y, radius: 8 } : null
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
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] })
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
