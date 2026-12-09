import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { ARRIVAL, EXIT, FADE, MOVE, TRAVEL, usePresence } from "./motion"

/*
  The "5 others" of the headline, as something you can ask about. It carries
  a dotted underline; pointing at it, focusing it or tapping it fans the
  people it stands for out of the words, onto a half circle hung under them.
  Names only, as the headline itself gives names: each one a small label that
  reads outward from its place on the arc. The labels are the app's ink pill
  (the selected side of its switches), so they stand clear of whatever part
  of the page they land on, in either theme.
*/
const EDGE = 8
// A label's height, and the least room between two labels or under the words.
const LABEL = 28
const GAP = 6

// Where the labels stand: angles from the right end round the bottom to the
// left, listed left to right. Three or more take the whole half circle; one
// hangs straight down and two share it.
const angles = (count) =>
  Array.from({ length: count }, (_, index) =>
    count < 3 ? Math.PI * (1 - (index + 0.5) / count) : Math.PI * (1 - index / (count - 1))
  )

// How much of a label lies left of its place: all of it at the left end of
// the arc, half at the bottom, none at the right end.
const leftShare = (angle) => (1 - Math.cos(angle)) / 2

// The labels' boxes on an arc `rx` wide and `ry` deep, around its centre.
const boxesOn = (widths, rx, ry) =>
  angles(widths.length).map((angle, index) => {
    const left = rx * Math.cos(angle) - leftShare(angle) * widths[index]
    const top = ry * Math.sin(angle) - LABEL / 2
    return { left, right: left + widths[index], top, bottom: top + LABEL }
  })

const crowded = (boxes) =>
  boxes.some((a, index) =>
    boxes.slice(index + 1).some((b) => a.left < b.right + GAP && b.left < a.right + GAP && a.top < b.bottom + GAP && b.top < a.bottom + GAP)
  )

// The smallest arc that holds labels of these widths apart: at least as wide
// as the words, then wider until nothing touches, up to the room the window
// gives (`widest`); past that it grows deeper instead.
function arcFor(widths, wordWidth, widest) {
  let rx = Math.min(widest, Math.max(40, wordWidth / 2))
  while (rx < widest && crowded(boxesOn(widths, rx, rx))) rx = Math.min(widest, rx + 4)
  let ry = rx
  while (ry < 600 && crowded(boxesOn(widths, rx, ry))) ry += 4
  return { rx, ry }
}

// The half circle hangs under the words, centred on them; near the side of
// a narrow screen it slides over to stay whole.
function under(widths, word, room) {
  const centre = word.left + word.width / 2
  const widest = Math.max(24, room / 2 - EDGE - Math.max(...widths))
  const { rx, ry } = arcFor(widths, word.width, widest)
  const boxes = boxesOn(widths, rx, ry)
  const left = Math.min(...boxes.map((box) => box.left))
  const right = Math.max(...boxes.map((box) => box.right))
  const shift = Math.max(EDGE - (centre + left), Math.min(0, room - EDGE - (centre + right)))
  return {
    left: word.width / 2 + shift,
    top: word.height + GAP + LABEL / 2,
    places: angles(widths.length).map((angle) => ({ x: rx * Math.cos(angle), y: ry * Math.sin(angle), share: leftShare(angle) })),
  }
}

export function OthersList({ people, children }) {
  const [open, setOpen] = useState(false)
  const [mounted, shown] = usePresence(open, EXIT)
  const [fan, setFan] = useState({ left: 0, top: 0, places: [] })
  const rootRef = useRef(null)
  const fanRef = useRef(null)

  // The fan is sized to the words, the names and the screen each time it opens.
  useLayoutEffect(() => {
    if (!mounted || !rootRef.current || !fanRef.current) return
    const widths = Array.from(fanRef.current.children, (label) => label.offsetWidth)
    const word = rootRef.current.getBoundingClientRect()
    const room = document.documentElement.clientWidth
    setFan(under(widths, word, room))
  }, [mounted, people])

  useEffect(() => {
    if (!open) return undefined
    const away = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false)
    }
    const escape = (event) => {
      if (event.key === "Escape") setOpen(false)
    }
    document.addEventListener("pointerdown", away)
    document.addEventListener("keydown", escape)
    return () => {
      document.removeEventListener("pointerdown", away)
      document.removeEventListener("keydown", escape)
    }
  }, [open])

  // One after another in reading order, the whole fan inside about 160ms.
  const step = people.length > 1 ? Math.min(40, 160 / (people.length - 1)) : 0

  return (
    <span
      ref={rootRef}
      className="relative inline-block whitespace-nowrap"
      onPointerEnter={(event) => event.pointerType === "mouse" && setOpen(true)}
      onPointerLeave={(event) => event.pointerType === "mouse" && setOpen(false)}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-label={`${children}: ${people.map((person) => person.name).join(", ")}`}
        onClick={() => setOpen((value) => !value)}
        onFocus={(event) => event.target.matches(":focus-visible") && setOpen(true)}
        onBlur={() => setOpen(false)}
        className="cursor-default rounded-md underline decoration-muted-foreground/70 decoration-dotted decoration-2 underline-offset-[7px] transition-colors hover:decoration-foreground"
        style={{ font: "inherit", letterSpacing: "inherit" }}
      >
        {children}
      </button>
      {mounted && (
        // The point the names fan out from, under the middle of the words. The
        // labels are read, not used, so the pointer passes through them.
        <span
          ref={fanRef}
          aria-hidden="true"
          className="pointer-events-none absolute z-30 block"
          style={{ left: fan.left, top: fan.top }}
        >
          {people.map((person, index) => {
            const place = fan.places[index] || { x: 0, y: 0, share: 0.5 }
            const delay = shown ? index * step : 0
            return (
              <span
                key={person.name}
                className="absolute left-0 top-0 flex items-center rounded-full bg-foreground px-3 text-[14px] font-medium leading-none tracking-normal text-background shadow-[0_4px_16px_rgb(0_0_0/0.18)]"
                style={{
                  height: LABEL,
                  opacity: shown ? 1 : 0,
                  transform: `translate(calc(${-place.share * 100}% + ${shown ? place.x : 0}px), calc(-50% + ${shown ? place.y : 0}px)) scale(${shown ? 1 : 0.6})`,
                  transition: shown
                    ? `transform ${MOVE}ms ${TRAVEL} ${delay}ms, opacity ${FADE}ms ${ARRIVAL} ${delay}ms`
                    : `transform ${EXIT}ms ${TRAVEL}, opacity ${EXIT}ms ${ARRIVAL}`,
                }}
              >
                {person.name}
              </span>
            )
          })}
        </span>
      )}
    </span>
  )
}
