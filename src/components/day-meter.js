import { Moon } from "lucide-react"
import { cn } from "../lib/utils"
import { formatHourRange, isWorkingAt, mod, toMinutes } from "../lib/time"

/*
  Where someone is in their own day, as a ruler under their card.

  The ruler is their whole 24 hours, a tick per half hour, as the Clock app
  draws time. Taller ticks are their working day: solid for the working time
  still ahead of them, quieter once it has passed or while they are off. The
  one orange tick is now, and the line underneath says it in words. The ticks
  are tints of the card's own text colour, so they sit on light, dusk and
  night cards alike.
*/

const DAY = 1440
const ink = (percent) => `color-mix(in srgb, currentColor ${percent}%, transparent)`
const pct = (minutes) => `${(mod(minutes, DAY) / DAY) * 100}%`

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

const halves = Array.from({ length: 48 }, (_, half) => half)

function Ticks({ day, minutes }) {
  const nowHalf = Math.floor(mod(minutes, DAY) / 30)
  return (
    <div className="flex h-4 items-center justify-between">
      {halves.map((half) => {
        const at = half * 30
        const inDay = mod(at - day.start, DAY) < day.length
        const ahead = day.working && mod(at - minutes, DAY) < day.left
        if (half === nowHalf) return <span key={half} className="h-4 w-[3px] rounded-full bg-now" />
        return (
          <span
            key={half}
            className={cn("w-0.5 rounded-full", inDay ? "h-2.5" : "h-1.5")}
            style={{ background: ink(ahead ? 88 : inDay ? 40 : 18) }}
          />
        )
      })}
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
      <Ticks day={day} minutes={minutes} />
      <div className={cn("mt-2 flex items-center justify-between gap-3 text-[13px]", muted)}>
        <Status day={day} strong={strong} />
        <span className="time-numerals shrink-0">{day.hours}</span>
      </div>
    </div>
  )
}
