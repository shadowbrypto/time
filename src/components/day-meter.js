import { useEffect, useRef, useState } from "react"
import { Moon } from "lucide-react"
import { threshold } from "../lib/dither"
import { cn } from "../lib/utils"
import { formatHourRange, isWorkingAt, mod, toMinutes } from "../lib/time"

/*
  Where someone is in their own day, as a ruler under their card.

  The ruler is their whole 24 hours as a strip of dither (DitherStrip), with
  one vermilion column for now, and the line underneath says it in words. It is
  drawn in the card's own text colour, so it sits on light, dusk and night
  cards alike.
*/

const DAY = 1440

const duration = (minutes) => {
  if (minutes < 60) return `${Math.max(1, Math.round(minutes))} min`
  const hours = Math.round(minutes / 30) / 2
  return `${hours} ${hours === 1 ? "hr" : "hrs"}`
}

// The facts the bar draws from, and the sentence that goes with it.
export function readDay(teammate, minutes) {
  const start = toMinutes(teammate.workingHours.start)
  const end = toMinutes(teammate.workingHours.end)
  const working = isWorkingAt(teammate, minutes)
  const length = mod(end - start, DAY) || DAY
  const left = mod(end - minutes, DAY)
  const until = mod(start - minutes, DAY)

  // In words for a screen reader; on screen the amount is set apart (Status).
  const status = working ? `${duration(left)} left in their day` : `Off, starts in ${duration(until)}`

  return { start, end, length, working, left, until, status, amount: duration(working ? left : until), hours: formatHourRange(start, end) }
}

// The day as one strip of ordered dither, 2px cells, in the card's own text
// colour. Off hours are a dotted baseline. The working day fills up: the part
// already spent thickens from a few dots at its start to dense at now, and
// what is still ahead is solid. "Now" is one vermilion column in the same grid.
const CELL = 2
const STRIP_ROWS = 5

function DitherStrip({ day, minutes }) {
  const canvasRef = useRef(null)
  const [width, setWidth] = useState(0)
  const [theme, setTheme] = useState(0)
  const nowRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || typeof ResizeObserver === "undefined") return undefined
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)))
    observer.observe(canvas)
    // The card's text colour changes with the theme.
    const watcher = new MutationObserver(() => setTheme((value) => value + 1))
    watcher.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] })
    return () => {
      observer.disconnect()
      watcher.disconnect()
    }
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || width === 0 || /jsdom/.test(navigator.userAgent)) return
    const context = canvas.getContext("2d")
    const cols = Math.floor(width / CELL)
    canvas.width = cols
    canvas.height = STRIP_ROWS
    const [r, g, b] = getComputedStyle(canvas).color.match(/[\d.]+/g).map(Number)
    const image = context.createImageData(cols, STRIP_ROWS)
    const spent = mod(minutes - day.start, DAY)
    for (let x = 0; x < cols; x += 1) {
      const at = ((x + 0.5) / cols) * DAY
      const into = mod(at - day.start, DAY)
      const inDay = into < day.length
      const ahead = day.working && mod(at - minutes, DAY) < day.left
      for (let y = 0; y < STRIP_ROWS; y += 1) {
        let alpha = 0
        if (ahead) alpha = 0.9
        else if (inDay) {
          const grown = day.working ? into / Math.max(1, spent) : 0.5
          if (0.12 + 0.6 * grown > threshold(x, y)) alpha = 0.62
        } else if (y === 2 && x % 3 === 0) alpha = 0.4
        if (!alpha) continue
        const cell = (y * cols + x) * 4
        image.data[cell] = r
        image.data[cell + 1] = g
        image.data[cell + 2] = b
        image.data[cell + 3] = Math.round(alpha * 255)
      }
    }
    // Now: one vermilion column in the grid, a clear cell either side of it.
    const nowCol = Math.min(cols - 1, Math.floor((mod(minutes, DAY) / DAY) * cols))
    const vermilion = getComputedStyle(nowRef.current).backgroundColor.match(/[\d.]+/g).map(Number)
    for (let y = 0; y < STRIP_ROWS; y += 1) {
      ;[-1, 0, 1].forEach((dx) => {
        const x = nowCol + dx
        if (x < 0 || x >= cols) return
        const cell = (y * cols + x) * 4
        image.data[cell] = vermilion[0]
        image.data[cell + 1] = vermilion[1]
        image.data[cell + 2] = vermilion[2]
        image.data[cell + 3] = dx === 0 ? 255 : 0
      })
    }
    context.putImageData(image, 0, 0)
  }, [day.start, day.length, day.left, day.working, minutes, width, theme])

  return (
    <div className="relative flex h-4 items-center">
      <canvas ref={canvasRef} className="block h-2.5 w-full" style={{ imageRendering: "pixelated" }} />
      {/* Only read for its colour, the app's "now" vermilion. */}
      <span ref={nowRef} className="hidden bg-now" />
    </div>
  )
}

const small = { size: 14, strokeWidth: 1.5, absoluteStrokeWidth: true, "aria-hidden": true, className: "shrink-0" }

// What is left of their day, or how long until it starts. A green dot while
// they are in working hours and the moon when they are not, the same two marks
// the rest of the app uses; the amount of time is in the card's main ink.
function Status({ day, strong }) {
  const amount = <span className={cn("time-numerals font-medium", strong)}>{day.amount}</span>
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      {day.working ? (
        <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-positive" />
      ) : (
        <Moon {...small} size={12} fill="currentColor" />
      )}
      <span className="truncate">{day.working ? <>{amount} left</> : <>Starts in {amount}</>}</span>
    </span>
  )
}

export function DayMeter({ teammate, minutes, muted, strong }) {
  const day = readDay(teammate, minutes)
  return (
    <div className="mt-3" role="img" aria-label={`${day.status}. Working hours ${day.hours}.`}>
      <DitherStrip day={day} minutes={minutes} />
      <div className={cn("mt-2 flex items-center justify-between gap-3 text-[13px]", muted)}>
        <Status day={day} strong={strong} />
        <span className="time-numerals shrink-0">{day.hours}</span>
      </div>
    </div>
  )
}
