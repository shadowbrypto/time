import { cn } from "../lib/utils"
import { GlobeView } from "./globe-view"

/*
  The top of a globe rising behind the sidebar's clock, in the same ordered
  dither as the maps and in the theme's own ink. It turns slowly; the half
  that shows is lit from the upper left, with soft coasts and a haze of dots
  for a rim. The place you are in is one square cell in the "now" vermilion,
  with a ring of dots widening from it. Decoration only.

  Drawn on the graphics card (lib/globe-webgl.js), or in JavaScript where
  there is no WebGL. With reduced motion it holds still, your side facing you.
*/
const load = () => import("../lib/globe-webgl")
const options = { motion: "spin", light: "studio", halo: false, pulse: true }

// `coordinates` are the viewer's own [longitude, latitude] when known.
export function SideArt({ coordinates, className }) {
  return (
    <GlobeView
      load={load}
      coordinates={coordinates}
      options={options}
      width={216}
      inset={3}
      draggable={false}
      className={cn("min-h-0 flex-1", className)}
    />
  )
}
