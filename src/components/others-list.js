import { useEffect, useRef } from "react"

/*
  The "5 others" of the headline, as something you can ask about. The words
  carry a dotted underline; pointing at them, focusing them or tapping them
  asks "who?", and the line under the headline answers: its sentence gives
  way to the names and comes back when you leave (see Timeline.js). Nothing is
  laid over the page, and the answer is one line of the page's own text
  whether it stands for two people or twelve.
*/

// At most this many names, then a count.
const NAMED = 5

// "Thabo and Lucien", "Thabo, Lucien, Priya, Kai, Mateo and 7 more".
export function othersLine(people) {
  const names = people.slice(0, NAMED).map((person) => person.name)
  const rest = people.length - names.length
  if (rest > 0) return `${names.join(", ")} and ${rest} more`
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0] || ""
}

// The words themselves. `open` and `onOpenChange` belong to whoever shows the answer.
export function OthersWord({ people, open, onOpenChange, children }) {
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const away = (event) => {
      if (ref.current && !ref.current.contains(event.target)) onOpenChange(false)
    }
    const escape = (event) => {
      if (event.key === "Escape") onOpenChange(false)
    }
    document.addEventListener("pointerdown", away)
    document.addEventListener("keydown", escape)
    return () => {
      document.removeEventListener("pointerdown", away)
      document.removeEventListener("keydown", escape)
    }
  }, [open, onOpenChange])

  return (
    <button
      ref={ref}
      type="button"
      aria-expanded={open}
      aria-label={`${children}: ${people.map((person) => person.name).join(", ")}`}
      onPointerEnter={(event) => event.pointerType === "mouse" && onOpenChange(true)}
      onPointerLeave={(event) => event.pointerType === "mouse" && onOpenChange(false)}
      onClick={() => onOpenChange(!open)}
      onFocus={(event) => event.target.matches(":focus-visible") && onOpenChange(true)}
      onBlur={() => onOpenChange(false)}
      className="cursor-default whitespace-nowrap rounded-md underline decoration-muted-foreground/70 decoration-dotted decoration-2 underline-offset-[7px] transition-colors hover:decoration-foreground aria-expanded:decoration-foreground"
      style={{ font: "inherit", letterSpacing: "inherit" }}
    >
      {children}
    </button>
  )
}
