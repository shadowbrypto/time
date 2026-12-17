import { useEffect, useState } from "react"
import { cn } from "../lib/utils"
import { Facepile } from "./avatar"

const phoneQuery = "(max-width: 639px)"

// True on phone-width screens, so the faces can be drawn smaller there.
function useIsPhone() {
  const [phone, setPhone] = useState(() => window.matchMedia(phoneQuery).matches)
  useEffect(() => {
    const media = window.matchMedia(phoneQuery)
    const onChange = (event) => setPhone(event.matches)
    media.addEventListener("change", onChange)
    return () => media.removeEventListener("change", onChange)
  }, [])
  return phone
}

// A count with everyone's face, always shown in full: nothing to hover or
// open. Each face names its person in a tooltip. On a phone the faces are
// smaller so a full team still fits on one line.
function PresenceGroup({ label, people, working }) {
  const phone = useIsPhone()

  if (people.length === 0) return null

  return (
    <div
      role="group"
      aria-label={`${people.length} ${label.toLowerCase()}: ${people.map((p) => p.name).join(", ")}`}
      className="tile flex min-h-[40px] max-w-full items-center gap-2.5 rounded-full border border-tile-line bg-surface py-[5px] pl-3.5 pr-[5px] max-sm:w-full"
    >
      <span
        aria-hidden="true"
        className={cn("h-2 w-2 shrink-0 rounded-full", working ? "bg-positive" : "bg-muted-foreground/50")}
      />
      {/* On a phone the pill spans the page, and the faces loosen to fill it. */}
      <span className="whitespace-nowrap text-[12px] font-medium">
        <span className="time-numerals">{people.length}</span> {label.toLowerCase()}
      </span>
      <Facepile people={people} showAll size={phone ? 24 : 28} spread={phone} />
    </div>
  )
}

export function PresenceSummary({ working, off }) {
  return (
    <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
      <PresenceGroup label="Working" people={working} working />
      <PresenceGroup label="Off" people={off} />
    </div>
  )
}
