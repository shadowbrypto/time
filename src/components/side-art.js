import { useEffect, useRef } from "react"
import { prefersStill } from "../lib/dither"
import { bayerCanvas, frameAt, landCanvas } from "../lib/globe"
import { cn } from "../lib/utils"
import { places, useShapes } from "./WorldMap"

/*
  The top of a globe rising behind the sidebar's clock, in the same ordered
  dither as the maps and in the theme's dither colour. It turns slowly; the half
  that shows is lit from the upper left, with soft coasts and a haze of dots
  for a rim. The place you are in is one square cell in vermilion (`place`), whatever the theme,
  with a ring of dots widening from it. Decoration only.

  Drawn on the graphics card (lib/globe-webgl.js), or in JavaScript
  (lib/globe-canvas.js) where there is no WebGL. With reduced motion it holds
  still, your side facing you. Off screen, nothing is drawn.
*/
// Finer cells than the flat maps (1.5px), so coasts read at this size.
const SIZE = 216
const CELLS = 144
const RADIUS = CELLS / 2 - 3
const renderers = [() => import("../lib/globe-webgl"), () => import("../lib/globe-canvas")]

// `coordinates` are the viewer's own [longitude, latitude] when known.
export function SideArt({ coordinates, className }) {
  const canvasRef = useRef(null)
  const { shapes } = useShapes()

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || shapes.countries.length === 0 || typeof Path2D === "undefined" || /jsdom/.test(navigator.userAgent)) {
      return undefined
    }
    let stopped = false
    let renderer = null
    let frame = 0
    canvas.width = CELLS
    canvas.height = CELLS
    const place = places[Intl.DateTimeFormat().resolvedOptions().timeZone]
    const here = coordinates || (place ? place.coordinates : null)

    // The colours come from the theme and are read again when it changes.
    const probe = document.createElement("span")
    probe.className = "hidden bg-place text-dither"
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
    themeWatcher.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] })

    let inView = true
    const viewWatcher = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting
    })
    viewWatcher.observe(canvas)

    const start = (module) => module.create({ canvas, cells: CELLS, radius: RADIUS, land: landCanvas(shapes.countries), bayer: bayerCanvas() })
    renderers[0]()
      .then(start)
      // No WebGL here: the same globe, worked out in JavaScript.
      .catch(() => renderers[1]().then(start))
      .then((made) => {
        if (stopped) {
          made.dispose()
          return
        }
        renderer = made
        const still = prefersStill()
        let seconds = 0
        let last = performance.now()
        const tick = (now) => {
          if (!still) seconds += Math.min(0.1, (now - last) / 1000)
          last = now
          if (inView) made.draw(frameAt(seconds, { here, cells: CELLS, radius: RADIUS, colours }))
          frame = requestAnimationFrame(tick)
        }
        frame = requestAnimationFrame(tick)
      })
      // Neither renderer could start: the space stays empty.
      .catch(() => {})

    return () => {
      stopped = true
      cancelAnimationFrame(frame)
      themeWatcher.disconnect()
      viewWatcher.disconnect()
      probe.remove()
      if (renderer) renderer.dispose()
    }
  }, [shapes, coordinates])

  return (
    <div aria-hidden="true" className={cn("pointer-events-none flex min-h-0 flex-1 items-end justify-center overflow-hidden", className)}>
      {/* Only the upper half shows, and it melts away toward its foot. */}
      <div
        className="shrink-0 overflow-hidden [mask-image:linear-gradient(black_62%,transparent)]"
        style={{ width: SIZE, height: SIZE / 2 - 6 }}
      >
        <canvas ref={canvasRef} className="block" style={{ width: SIZE, height: SIZE, imageRendering: "pixelated" }} />
      </div>
    </div>
  )
}
