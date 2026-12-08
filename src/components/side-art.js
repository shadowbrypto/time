import { useEffect, useRef } from "react"
import { smoothstep, threshold } from "../lib/dither"
import { cn } from "../lib/utils"
import { places, useShapes } from "./WorldMap"

/*
  The top of a globe rising behind the sidebar's clock, in the same ordered
  dither as the maps and in the theme's own ink. It is still: the half that
  shows is your side of the world, lit from the upper left, with soft coasts
  and a haze of dots for a rim. The place you are in is one square cell in
  the "now" vermilion. Decoration only.
*/
// Finer cells than the flat maps (1.5px), so coasts read at this size.
const SIZE = 216
const CELLS = 144
const RADIUS = CELLS / 2 - 3
const RADIANS = Math.PI / 180
const LIGHT = [-0.5, 0.48, 0.72].map((part) => part / Math.hypot(0.5, 0.48, 0.72))
// The land as a flat picture to look places up in: two cells per degree.
const MAP_W = 720
const MAP_H = 360

// How much of each cell is land, from 0 to 1, with softened coasts so the
// dots along a shoreline thin out instead of switching on and off as it turns.
function landPicture(countries) {
  const canvas = document.createElement("canvas")
  canvas.width = MAP_W
  canvas.height = MAP_H
  const context = canvas.getContext("2d", { willReadFrequently: true })
  if ("filter" in context) context.filter = "blur(1.4px)"
  // The country paths are in units of 3 degrees, from 180°W and 78°N.
  context.setTransform(6, 0, 0, 6, 0, 24)
  context.fillStyle = "#f00"
  countries.forEach((country) => context.fill(new Path2D(country.d)))
  const { data } = context.getImageData(0, 0, MAP_W, MAP_H)
  const land = new Float32Array(MAP_W * MAP_H)
  for (let cell = 0; cell < land.length; cell += 1) land[cell] = data[cell * 4 + 3] / 255
  return land
}

// The land cover at a place, blended between the four cells around it.
function coverAt(land, lon, lat) {
  const u = ((lon + 180) / 360) * MAP_W - 0.5
  const v = Math.max(0, Math.min(MAP_H - 1.001, ((90 - lat) / 180) * MAP_H - 0.5))
  const x0 = Math.floor(u)
  const y0 = Math.floor(v)
  const fx = u - x0
  const fy = v - y0
  const left = ((x0 % MAP_W) + MAP_W) % MAP_W
  const right = (left + 1) % MAP_W
  const top = land[y0 * MAP_W + left] * (1 - fx) + land[y0 * MAP_W + right] * fx
  const bottom = land[(y0 + 1) * MAP_W + left] * (1 - fx) + land[(y0 + 1) * MAP_W + right] * fx
  return top * (1 - fy) + bottom * fy
}


// `light` is the direction the light comes from; `ink` and `mark` are colours.
function paintGlobe(context, land, { facing, tilt, here, light: sun, ink, mark }) {
  const image = context.createImageData(CELLS, CELLS)
  const centre = CELLS / 2
  const [sinTilt, cosTilt] = [Math.sin(tilt), Math.cos(tilt)]
  for (let y = 0; y < CELLS; y += 1) {
    for (let x = 0; x < CELLS; x += 1) {
      const nx = (x + 0.5 - centre) / RADIUS
      const ny = (centre - y - 0.5) / RADIUS
      const flat = nx * nx + ny * ny
      if (flat > 1) continue
      const nz = Math.sqrt(1 - flat)
      // Tip the globe toward the viewer, then find the place under this cell.
      const up = ny * cosTilt + nz * sinTilt
      const out = nz * cosTilt - ny * sinTilt
      const lat = Math.asin(up)
      const lon = facing + Math.atan2(nx, out) / RADIANS
      const cover = coverAt(land, ((((lon + 180) % 360) + 360) % 360) - 180, lat / RADIANS)
      // Lit from the upper left; the far side falls into shade.
      const light = Math.max(0, sun[0] * nx + sun[1] * ny + sun[2] * nz)

      // Land carries the light; the sea is clear but for a breath of shade
      // on the dark side; the rim is a haze of dots, not a drawn line.
      const rim = smoothstep(0.8, 1, flat)
      const density = Math.max(
        cover * (0.3 + 0.55 * light),
        0.16 * (1 - light) * (1 - cover) * smoothstep(0.2, 0.9, flat),
        0.4 * rim * rim
      )
      if (density <= threshold(x, y)) continue
      // The outermost cells fade, so the edge of the disc is soft.
      const alpha = (0.5 + 0.4 * light) * (1 - smoothstep(0.965, 1, flat))
      const at = (y * CELLS + x) * 4
      image.data[at] = ink[0]
      image.data[at + 1] = ink[1]
      image.data[at + 2] = ink[2]
      image.data[at + 3] = Math.round(Math.min(1, alpha) * 255)
    }
  }

  // Your own place: one square cell in the app's "now" vermilion, set on the
  // grid, with a clear cell around it. It dims as it nears the rim and is
  // gone on the far side.
  if (here) {
    const lat = here[1] * RADIANS
    const turn = (here[0] - facing) * RADIANS
    const px = Math.cos(lat) * Math.sin(turn)
    const upward = Math.sin(lat)
    const outward = Math.cos(lat) * Math.cos(turn)
    const py = upward * cosTilt - outward * sinTilt
    const pz = upward * sinTilt + outward * cosTilt
    if (pz > 0.04) {
      const cx = Math.round(centre + px * RADIUS - 0.5)
      const cy = Math.round(centre - py * RADIUS - 0.5)
      const strength = smoothstep(0.04, 0.3, pz)
      for (let dy = -3; dy <= 3; dy += 1) {
        for (let dx = -3; dx <= 3; dx += 1) {
          const x = cx + dx
          const y = cy + dy
          if (x < 0 || y < 0 || x >= CELLS || y >= CELLS) continue
          const at = (y * CELLS + x) * 4
          const inside = Math.abs(dx) <= 1 && Math.abs(dy) <= 1
          if (!inside) {
            // The clear cell around it, only where the mark is at full strength.
            if (Math.abs(dx) <= 2 && Math.abs(dy) <= 2) image.data[at + 3] *= 1 - strength
            continue
          }
          image.data[at] = mark[0]
          image.data[at + 1] = mark[1]
          image.data[at + 2] = mark[2]
          image.data[at + 3] = Math.round(255 * strength)
        }
      }
    }
  }
  context.putImageData(image, 0, 0)
}

// `coordinates` are the viewer's own [longitude, latitude] when known.
export function SideArt({ coordinates, className }) {
  const canvasRef = useRef(null)
  const { shapes } = useShapes()

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || shapes.countries.length === 0 || typeof Path2D === "undefined" || /jsdom/.test(navigator.userAgent)) {
      return undefined
    }
    const context = canvas.getContext("2d")
    canvas.width = CELLS
    canvas.height = CELLS
    const land = landPicture(shapes.countries)
    const place = places[Intl.DateTimeFormat().resolvedOptions().timeZone]
    const here = coordinates || (place ? place.coordinates : null)
    // Without a known city, your own meridian still faces you.
    const facing = here ? here[0] : (-new Date().getTimezoneOffset() / 60) * 15
    // Tipped so your place sits well up in the half that shows.
    const tilt = here ? Math.max(-40, Math.min(40, here[1] - 42)) * RADIANS : 8 * RADIANS

    // The colours come from the theme and are read again when it changes.
    const probe = document.createElement("span")
    probe.className = "hidden bg-now text-foreground"
    canvas.parentNode.appendChild(probe)
    const draw = () => {
      const style = getComputedStyle(probe)
      paintGlobe(context, land, {
        facing,
        tilt,
        here,
        light: LIGHT,
        ink: style.color.match(/[\d.]+/g).slice(0, 3).map(Number),
        mark: style.backgroundColor.match(/[\d.]+/g).slice(0, 3).map(Number),
      })
    }
    draw()
    const themeWatcher = new MutationObserver(draw)
    themeWatcher.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] })
    return () => {
      themeWatcher.disconnect()
      probe.remove()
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
