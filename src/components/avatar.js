import { useState } from "react"
import { cn } from "../lib/utils"
import { ARRIVAL, FADE, MOVE, TRAVEL } from "./motion"

// Photo with an initial as the fallback. `label` is only for places where the
// name is not printed next to the photo; otherwise the image stays decorative.
// Photos load straight away (they are small and most are on the first
// screen); pass `loading="lazy"` for ones further down, such as the map.
export function Avatar({ teammate, size = 40, label, loading = "eager", className }) {
  const [failed, setFailed] = useState(false)

  return (
    <span
      className={cn("relative inline-flex shrink-0 overflow-hidden rounded-full bg-muted", className)}
      style={{ width: size, height: size }}
      data-tip={label}
    >
      {failed ? (
        <span
          role={label ? "img" : undefined}
          aria-label={label}
          aria-hidden={label ? undefined : true}
          className="m-auto font-semibold text-muted-foreground"
          style={{ fontSize: Math.round(size * 0.42) }}
        >
          {teammate.name.charAt(0).toUpperCase()}
        </span>
      ) : (
        <img
          src={teammate.avatar}
          alt={label || ""}
          width={size}
          height={size}
          loading={loading}
          decoding="async"
          draggable={false}
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      )}
    </span>
  )
}

export const OVERLAP = 8

// One place in the pile. A closed slot has no width, so opening it pushes its
// neighbours aside continuously while the face fades and grows in with it.
function Slot({ open, first, size, delay, spread, last, children }) {
  // Spread: every place but the last takes an equal share of the row, up to
  // its own width and 2px, and the face overhangs a narrower place. So the
  // faces overlap exactly as much as the row needs, and never run out of it.
  if (spread)
    return (
      <span
        className="inline-flex min-w-0 justify-start"
        style={last ? { flex: "none", width: size } : { flex: "1 1 0", maxWidth: size + 2 }}
      >
        {children}
      </span>
    )
  return (
    <span
      aria-hidden={open ? undefined : true}
      className="inline-flex shrink-0 justify-center"
      style={{
        width: open ? size : 0,
        marginLeft: open && !first ? -OVERLAP : 0,
        opacity: open ? 1 : 0,
        transform: open ? "scale(1)" : "scale(0.6)",
        transition: `width ${MOVE}ms ${TRAVEL} ${delay}ms, margin-left ${MOVE}ms ${TRAVEL} ${delay}ms, opacity ${FADE}ms ${ARRIVAL} ${delay}ms, transform ${FADE}ms ${ARRIVAL} ${delay}ms`,
      }}
    >
      {children}
    </span>
  )
}

// Overlapping faces. Each one carries an opaque ring in the colour of the
// surface it sits on, so nothing shows through the overlap.
//
// With `expandable`, the faces past `max` stay mounted and `showAll` opens
// them one after another in reading order (and closes them last-first) while
// the "+N" chip gives up its place. Nothing pops and the pill resizes as one.
//
// With `spread`, the pile takes the room it is given and shares it between
// the faces, so they overlap less (up to standing 2px apart) in a wide row.
export function Facepile({
  people,
  max = 3,
  size = 28,
  showAll = false,
  expandable = false,
  ringClassName = "ring-surface",
  spread = false,
}) {
  const extras = Math.max(0, people.length - max)
  const rendered = expandable ? people : showAll ? people : people.slice(0, max)
  const hidden = people.length - (showAll ? people.length : Math.min(max, people.length))
  // Keep the whole stagger under about 160ms however long the list is.
  const step = extras > 0 ? Math.min(40, 160 / extras) : 0

  return (
    <span
      className={cn("flex items-center", spread && "ml-auto min-w-0 flex-1")}
      style={spread ? { maxWidth: rendered.length * size + (rendered.length - 1) * 2 } : undefined}
    >
      {rendered.map((teammate, index) => {
        const extraIndex = index - max
        const open = extraIndex < 0 || showAll
        const delay = extraIndex < 0 ? 0 : (showAll ? extraIndex : extras - 1 - extraIndex) * step
        return (
          <Slot key={teammate.id} open={open} first={index === 0} size={size} delay={delay} spread={spread} last={index === rendered.length - 1}>
            <Avatar teammate={teammate} size={size} label={teammate.name} className={cn("ring-2", ringClassName)} />
          </Slot>
        )
      })}
      {(expandable ? extras > 0 : hidden > 0) && (
        <Slot open={!showAll} first={false} size={size} delay={showAll ? 0 : extras * step}>
          <span
            className={cn(
              "time-numerals relative inline-flex shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-semibold text-muted-foreground ring-2",
              ringClassName
            )}
            style={{ width: size, height: size }}
          >
            +{extras}
          </span>
        </Slot>
      )}
    </span>
  )
}
