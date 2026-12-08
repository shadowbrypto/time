import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { Avatar } from "./avatar"
import { ARRIVAL, EXIT, FADE, usePresence } from "./motion"

/*
  The "5 others" of the headline, as something you can ask about. It carries
  a dotted underline; pointing at it, focusing it or tapping it opens a small
  card under the words with the people it stands for: photo, name and place.
  The card looks like the map's hover card.
*/
const EDGE = 8

export function OthersList({ people, children }) {
  const [open, setOpen] = useState(false)
  const [mounted, shown] = usePresence(open, EXIT)
  const [shift, setShift] = useState(0)
  const rootRef = useRef(null)
  const cardRef = useRef(null)

  // Near the side of a narrow screen the card slides over to stay whole.
  useLayoutEffect(() => {
    if (!mounted || !rootRef.current || !cardRef.current) return
    const word = rootRef.current.getBoundingClientRect()
    const half = cardRef.current.offsetWidth / 2
    const centre = word.left + word.width / 2
    const room = document.documentElement.clientWidth
    setShift(Math.max(EDGE + half - centre, Math.min(0, room - EDGE - half - centre)))
  }, [mounted])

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
        // The padding above the card joins it to the words, so the pointer
        // can travel onto it without it closing.
        <span aria-hidden="true" className="absolute left-1/2 top-full z-30 block pt-2" style={{ transform: `translateX(calc(-50% + ${shift}px))` }}>
          <span
            ref={cardRef}
            className="block rounded-xl border border-border/60 bg-popover p-1.5 text-popover-foreground shadow-[0_8px_30px_rgb(0_0_0/0.18)]"
            style={{
              opacity: shown ? 1 : 0,
              transform: shown ? "none" : "translateY(-4px)",
              transition: `opacity ${shown ? FADE : EXIT}ms ${ARRIVAL}, transform ${shown ? FADE : EXIT}ms ${ARRIVAL}`,
            }}
          >
            {people.map((person) => (
              <span key={person.name} className="flex items-center gap-2.5 rounded-[7px] px-2 py-1.5">
                <Avatar teammate={person} size={24} />
                <span className="text-[14px] font-medium leading-none tracking-normal">{person.name}</span>
                <span className="ml-auto pl-4 text-[13px] font-normal leading-none tracking-normal text-muted-foreground">{person.timezoneDisplay}</span>
              </span>
            ))}
          </span>
        </span>
      )}
    </span>
  )
}
