import { useCallback, useState } from "react"
import { CityCode } from "../components/city-code"
import { SectionTitle } from "../components/section-title"
import { GlobeView } from "../components/globe-view"
import { cn } from "../lib/utils"
import { useViewerPlace } from "../lib/viewer-place"

/*
  LAB (not part of the app): the sidebar's half globe, turning. The polished
  one first, then the same globe from other renderers for comparison. Open /lab.
*/
const renderers = [
  {
    id: "polished",
    name: "Polished: WebGL, a clean half circle",
    adds: "1 KB",
    note: "The plain WebGL globe, finished: one unbroken line draws the rim down to a flat foot, the land thins out toward the foot, and the air keeps close to the rim.",
    load: () => import("../lib/globe-webgl"),
    dome: true,
  },
  {
    id: "webgl",
    name: "Plain WebGL shader",
    adds: "1 KB",
    note: "No library. The graphics card works out every cell: sphere, land, light and dither in one small shader.",
    load: () => import("../lib/globe-webgl"),
  },
  {
    id: "three",
    name: "three.js scene + dither pass",
    adds: "131 KB",
    note: "A real 3D scene (sphere, air, drifting clouds) drawn small, then turned into dither by a second pass. Anything 3D could go through it.",
    load: () => import("../lab/render-three"),
    clouds: true,
  },
  {
    id: "ogl",
    name: "OGL",
    adds: "14 KB",
    note: "The same shader as the first, run through a small WebGL library. Same picture; the library only tidies the code.",
    load: () => import("../lab/render-ogl"),
  },
  {
    id: "canvas",
    name: "2D canvas, no GPU",
    adds: "1 KB",
    note: "Every cell worked out in JavaScript, the way today's still globe is painted, and the way the dithercn globe works.",
    load: () => import("../lib/globe-canvas"),
  },
  {
    id: "cobe",
    name: "cobe + dither on top",
    adds: "7 KB",
    note: "A ready-made dotted globe library with its own map and light, shrunk and put through our dither.",
    load: () => import("../lab/render-cobe"),
  },
]

function Choice({ label, value, options, onChange }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="text-[13px] text-muted-foreground">{label}</span>
      <div role="group" aria-label={label} className="inline-flex rounded-full border border-tile-line bg-surface p-[3px]">
        {options.map(([id, text]) => (
          <button
            key={String(id)}
            type="button"
            aria-pressed={value === id}
            onClick={() => onChange(id)}
            className={cn(
              "hit-target h-7 rounded-full px-3 text-[13px] font-medium transition-colors",
              value === id ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  )
}

function Trial({ renderer, options, cell, coordinates, city, whole }) {
  const [stats, setStats] = useState(null)
  const onStats = useCallback((next) => setStats(next), [])
  const now = new Date()
  return (
    <article className="flex flex-col gap-4 sm:flex-row sm:items-stretch">
      {/* The sidebar's foot, at its real width, so each globe is seen where it would live. */}
      <div className="flex w-[240px] shrink-0 flex-col overflow-hidden rounded-[20px] border border-tile-line bg-surface px-3 pb-3 pt-4">
        <GlobeView
          key={`${renderer.id}-${cell}`}
          load={renderer.load}
          coordinates={coordinates}
          options={options}
          cell={cell}
          whole={whole}
          dome={Boolean(renderer.dome)}
          onStats={onStats}
          className={cn("-mx-3", whole ? "h-[240px]" : "h-[120px]")}
        />
        <div className="mt-3 flex items-center gap-3">
          {city && <CityCode code={city.slice(0, 3).toUpperCase()} minutes={now.getHours() * 60 + now.getMinutes()} size={44} />}
          <p className="text-[12px] leading-tight text-muted-foreground">Drag the globe to turn it</p>
        </div>
      </div>
      <div className="min-w-0 flex-1 py-1">
        <h3 className="text-[15px] font-semibold">{renderer.name}</h3>
        <p className="mt-1 max-w-[52ch] text-[13px] text-muted-foreground">{renderer.note}</p>
        <dl className="time-numerals mt-3 grid max-w-[360px] grid-cols-3 gap-3 text-[13px]">
          <div>
            <dt className="text-muted-foreground">Frames a second</dt>
            <dd className="mt-0.5 text-[20px] font-light">{stats && stats.fps ? stats.fps : "–"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Work per frame</dt>
            <dd className="mt-0.5 text-[20px] font-light">{stats && stats.ms !== undefined ? `${stats.ms.toFixed(2)} ms` : "–"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Added download</dt>
            <dd className="mt-0.5 text-[20px] font-light">{renderer.adds}</dd>
          </div>
        </dl>
        {stats && stats.error && <p className="mt-2 text-[13px] text-now-text">Could not start: {stats.error}</p>}
      </div>
    </article>
  )
}

export default function Lab() {
  const { city, coordinates } = useViewerPlace()
  const [motion, setMotion] = useState("spin")
  const [light, setLight] = useState("studio")
  const [halo, setHalo] = useState(false)
  const [pulse, setPulse] = useState(true)
  const [clouds, setClouds] = useState(true)
  const [cell, setCell] = useState(1.5)
  const [whole, setWhole] = useState(false)
  const yesNo = [
    [true, "On"],
    [false, "Off"],
  ]

  return (
    <div className="space-y-8">
      <header>
        <h1 tabIndex={-1} className="text-[28px] font-bold leading-[1.15] tracking-[-0.022em] sm:text-[34px]">
          Turning globe
        </h1>
        <p className="mt-1.5 max-w-[68ch] text-muted-foreground">
          The sidebar’s half globe, moving, with your city marked. The first is the finished one; the rest are the same globe drawn by
          other tools, for comparison. The settings apply to all of them.
        </p>
      </header>

      <section className="space-y-4">
        <div className="flex">
          <SectionTitle>Settings</SectionTitle>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-3">
          <Choice label="Motion" value={motion} onChange={setMotion} options={[["spin", "Spin"], ["sway", "Sway near you"], ["still", "Still"]]} />
          <Choice label="Light" value={light} onChange={setLight} options={[["studio", "Upper left"], ["sun", "Real sun, now"]]} />
          <Choice label="Air around the rim" value={halo} onChange={setHalo} options={yesNo} />
          <Choice label="Pulse on your city" value={pulse} onChange={setPulse} options={yesNo} />
          <Choice label="Clouds (three.js only)" value={clouds} onChange={setClouds} options={yesNo} />
          <Choice label="Dot size" value={cell} onChange={setCell} options={[[1, "Fine"], [1.5, "As now"], [2, "Coarse"]]} />
          <Choice label="Show" value={whole} onChange={setWhole} options={[[false, "Top half"], [true, "Whole globe"]]} />
        </div>
      </section>

      <section className="space-y-6">
        <div className="flex">
          <SectionTitle>Globes</SectionTitle>
        </div>
        {renderers.map((renderer) => (
          <Trial
            key={renderer.id}
            renderer={renderer}
            options={{ motion, light, halo, pulse, clouds: clouds && Boolean(renderer.clouds), dome: Boolean(renderer.dome) && !whole }}
            cell={cell}
            coordinates={coordinates}
            city={city}
            whole={whole}
          />
        ))}
      </section>
    </div>
  )
}
