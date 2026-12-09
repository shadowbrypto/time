import { createContext, useContext, useEffect, useMemo, useState } from "react"
import { createPortal } from "react-dom"
import { ARRIVAL, EXIT, FADE, MOVE, TRAVEL } from "./motion"

/*
  The middle of the phone's top bar. The bar stays at the top of the screen
  as the page scrolls: app mark on the left, appearance on the right, and
  between them the one thing the page is about ("7 working" on the Timeline,
  the picked time on the Scheduler). A page hands that over with `BarInfo`.

  The page states it in full under its own headline, so the bar only takes it
  over once that block (`anchor`) has scrolled up behind the bar.
*/
const BarContext = createContext(null)

// Height of the bar, which covers the top of the scrolling page.
export const BAR_HEIGHT = 52
// How far below its place the page's word waits before it comes up.
const RISE = 10

export function BarProvider({ children }) {
  const [slot, setSlot] = useState(null)
  const value = useMemo(() => ({ slot, setSlot }), [slot])
  return <BarContext.Provider value={value}>{children}</BarContext.Provider>
}

export const useBar = () => useContext(BarContext)

// `interactive`: the page hands over something to press (the Scheduler's
// suggested slot), so it is offered to everyone, not only shown.
export function BarInfo({ anchor, interactive = false, children }) {
  const { slot } = useBar()
  const [past, setPast] = useState(false)
  const show = past && Boolean(children)

  useEffect(() => {
    const block = anchor.current
    const main = document.getElementById("main")
    if (!block || !main || typeof IntersectionObserver === "undefined") return undefined
    const observer = new IntersectionObserver(
      ([entry]) => setPast(!entry.isIntersecting && entry.boundingClientRect.top < BAR_HEIGHT),
      { root: main, rootMargin: `-${BAR_HEIGHT}px 0px 0px 0px` }
    )
    observer.observe(block)
    return () => observer.disconnect()
  }, [anchor])

  if (!slot) return null
  // Otherwise the page says the same thing in its own words, and this copy
  // is for the eye. Out of the bar, it can be neither pressed nor reached.
  return createPortal(
    // It comes up into the bar as the page's own block goes up behind it,
    // and drops back out, quicker, when that block returns.
    <span
      aria-hidden={interactive && show ? undefined : true}
      inert={show ? undefined : true}
      className="flex min-w-0 items-center gap-2 whitespace-nowrap"
      style={{
        opacity: show ? 1 : 0,
        transform: show ? "none" : `translateY(${RISE}px)`,
        transition: show
          ? `opacity ${FADE}ms ${ARRIVAL}, transform ${MOVE}ms ${TRAVEL}`
          : `opacity ${EXIT}ms ${ARRIVAL}, transform ${EXIT}ms ${TRAVEL}`,
      }}
    >
      {children}
    </span>,
    slot
  )
}
