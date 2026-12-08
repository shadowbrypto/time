import { useEffect, useRef } from "react"
import { places, useShapes } from "./WorldMap"
import { prefersStill } from "../lib/dither"
import { cn } from "../lib/utils"
import { bayerCanvas, frameAt, landCanvas } from "../lib/globe"

/*
  One turning globe in the app's dither, your place marked on it. It is drawn
  by whichever renderer `load` brings in; if that one cannot start (no WebGL),
  the 2D canvas renderer takes over. The size, the theme's colours, the clock
  and dragging are the same for all of them.

  `load` resolves to a module with `create` (see lib/globe.js). `width` is the
  globe's box in px, `inset` the clear cells kept around the disc. `options` may
  change at any time without restarting the renderer. `onStats` is told, twice
  a second, the frames per second and the milliseconds each frame's drawing
  call took on the main thread.
*/
const WIDTH = 232
const fallback = () => import("../lib/globe-canvas")
const FRICTION = 3.5

export function GlobeView({ load, coordinates, options, cell = 1.5, width = WIDTH, inset, draggable = true, whole = false, dome = false, onStats, className }) {
  const canvasRef = useRef(null)
  const { shapes } = useShapes()
  const optionsRef = useRef(options)
  optionsRef.current = options
  const statsRef = useRef(onStats)
  statsRef.current = onStats
  // How far the globe has been turned by hand, and how fast it is still coasting.
  const hand = useRef({ turn: 0, speed: 0, dragging: false, idle: 1 })
  // An even count, so the middle of the globe falls between two rows of cells.
  const cells = 2 * Math.round(width / cell / 2)
  const radius = cells / 2 - (inset === undefined ? Math.round(cells * 0.07) : inset)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || shapes.countries.length === 0 || /jsdom/.test(navigator.userAgent)) return undefined
    let stopped = false
    let renderer = null
    let frame = 0
    canvas.width = cells
    canvas.height = cells
    const place = places[Intl.DateTimeFormat().resolvedOptions().timeZone]
    const here = coordinates || (place ? place.coordinates : null)

    // The colours come from the theme and are read again when it changes.
    const probe = document.createElement("span")
    probe.className = "hidden bg-now text-foreground"
    canvas.parentNode.appendChild(probe)
    const read = () => {
      const style = getComputedStyle(probe)
      return {
        ink: style.color.match(/[\d.]+/g).slice(0, 3).map(Number),
        mark: style.backgroundColor.match(/[\d.]+/g).slice(0, 3).map(Number),
      }
    }
    let colours = read()
    const themeWatcher = new MutationObserver(() => {
      colours = read()
    })
    themeWatcher.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] })

    // Off screen, nothing is drawn.
    let inView = true
    const viewWatcher = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting
    })
    viewWatcher.observe(canvas)

    const start = (module) => module.create({ canvas, cells, radius, land: landCanvas(shapes.countries), bayer: bayerCanvas(), here })
    Promise.resolve(load())
      .then(start)
      // No WebGL here: the same globe, worked out in JavaScript.
      .catch((error) => (load === fallback ? Promise.reject(error) : fallback().then(start)))
      .then((made) => {
        if (stopped) {
          made.dispose()
          return
        }
        renderer = made
        const still = prefersStill()
        let seconds = 0
        let last = performance.now()
        let cost = 0
        let rate = 60
        let told = last
        const tick = (now) => {
          const delta = Math.min(0.1, (now - last) / 1000)
          last = now
          if (inView) {
            const moving = optionsRef.current.motion !== "still" && !still
            if (moving) seconds += delta
            // After a drag the globe coasts to a stop, then its own motion comes back.
            const state = hand.current
            if (!state.dragging) {
              const decay = Math.exp(-delta * FRICTION)
              state.turn += (state.speed * (1 - decay)) / FRICTION
              state.speed *= decay
              state.idle += (1 - state.idle) * (1 - Math.exp(-delta * 1.2))
            }
            const view = frameAt(seconds, { here, cells, radius, options: optionsRef.current, colours, turn: state.turn })
            const before = performance.now()
            made.draw(view)
            cost += (performance.now() - before - cost) * 0.1
            if (delta > 0) rate += (1 / delta - rate) * 0.1
            if (now - told > 500 && statsRef.current) {
              told = now
              statsRef.current({ fps: Math.round(rate), ms: cost })
            }
          }
          frame = requestAnimationFrame(tick)
        }
        frame = requestAnimationFrame(tick)
      })
      .catch((error) => {
        if (statsRef.current) statsRef.current({ error: String(error.message || error) })
      })

    return () => {
      stopped = true
      cancelAnimationFrame(frame)
      themeWatcher.disconnect()
      viewWatcher.disconnect()
      probe.remove()
      if (renderer) renderer.dispose()
    }
  }, [shapes, coordinates, load, cells, radius])

  // Dragging sideways turns the globe, with the land kept under the pointer.
  const drag = useRef(null)
  const perPixel = 180 / Math.PI / (radius * cell)
  const onPointerDown = (event) => {
    if (event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { x: event.clientX, time: event.timeStamp }
    hand.current.dragging = true
    hand.current.speed = 0
  }
  const onPointerMove = (event) => {
    if (!drag.current) return
    const by = -(event.clientX - drag.current.x) * perPixel
    const seconds = Math.max((event.timeStamp - drag.current.time) / 1000, 1 / 240)
    hand.current.turn += by
    hand.current.speed = Math.max(-600, Math.min(600, hand.current.speed * 0.3 + (by / seconds) * 0.7))
    drag.current = { x: event.clientX, time: event.timeStamp }
  }
  const onPointerUp = (event) => {
    if (!drag.current) return
    if (event.timeStamp - drag.current.time > 80) hand.current.speed = 0
    drag.current = null
    hand.current.dragging = false
  }

  const side = cells * cell
  return (
    <div
      aria-hidden="true"
      {...(draggable ? { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp } : {})}
      className={cn(
        "flex select-none items-end justify-center overflow-hidden",
        draggable ? "cursor-grab touch-pan-y active:cursor-grabbing" : "pointer-events-none",
        className
      )}
    >
      {/* As in the sidebar, only the upper half shows, melting away toward its foot. */}
      <div
        className={cn("shrink-0 overflow-hidden", !whole && !dome && "[mask-image:linear-gradient(black_62%,transparent)]")}
        style={{ width: side, height: whole ? side : dome ? side / 2 : side / 2 - 6 }}
      >
        <canvas ref={canvasRef} key={`${cells}`} className="block" style={{ width: side, height: side, imageRendering: "pixelated" }} />
      </div>
    </div>
  )
}
