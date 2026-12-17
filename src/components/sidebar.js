import { useEffect, useRef, useState } from "react"
import { NavLink } from "react-router-dom"
import { Ghost, Moon, PanelLeft, Sun } from "lucide-react"
import { cn } from "../lib/utils"
import { clockParts, shortPlace, useNow } from "../lib/time"
import { useViewerPlace } from "../lib/viewer-place"
import { CityCode } from "./city-code"
import { SectionTitle } from "./section-title"
import { SideArt } from "./side-art"
import { BAR_HEIGHT, useBar } from "./bar-info"
import { Glyph, utilityIcon } from "./icons"
import { MOVE, TRAVEL, useThumb } from "./motion"
import { useTheme } from "./theme-provider"

const menuItems = [
  { title: "Timeline", glyph: "clock", href: "/timeline" },
  { title: "Scheduler", glyph: "calendar", href: "/scheduler" },
]

const themes = [
  { id: "light", label: "Light", icon: Sun },
  { id: "dark", label: "Dark", icon: Moon },
  // Black and white, following the device's light or dark setting.
  { id: "system", label: "Ghost mode", icon: Ghost },
]

const collapsedKey = "timetosync-sidebar-collapsed"
// Short enough to sit beside the city tile on one line in any language.
const dateFormat = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short" })

// Width moves on the travel curve; labels fade out before the edge reaches
// them and fade back once it has passed, so the moving edge never cuts text.
const label = (collapsed) =>
  cn(
    "whitespace-nowrap transition-opacity",
    collapsed ? "pointer-events-none opacity-0" : "opacity-100 delay-150"
  )

const readCollapsed = () => {
  try {
    return localStorage.getItem(collapsedKey) === "1"
  } catch (e) {
    return false
  }
}

// The glyph for the current appearance. All three share one cell and cross
// over, so a press turns one into the next instead of swapping it.
function AppearanceGlyph({ theme, size = 16 }) {
  return (
    <span aria-hidden="true" className="grid" style={{ width: size, height: size }}>
      {themes.map((item) => (
        <item.icon
          key={item.id}
          {...utilityIcon}
          size={size}
          fill="currentColor"
          className="col-start-1 row-start-1 transition-[opacity,transform]"
          style={{
            opacity: item.id === theme ? 1 : 0,
            transform: item.id === theme ? "none" : "scale(0.6) rotate(-45deg)",
          }}
        />
      ))}
    </span>
  )
}

const nextOf = (theme) => themes[(themes.findIndex((item) => item.id === theme) + 1) % themes.length]

// Every row is a 44px icon cell followed by its label. Collapsing only
// narrows the panel to that cell, so icons never move: the collapsed panel's
// inside is exactly one cell wide, and expanded, every label (the app name
// too) starts at the same x, right after the cell. The clock's text lines up
// with the icons above it.
// Tabular digits sit in equal-width cells, so a large "1" starts further in
// than an "8". This is how far to pull 30px numerals left so their ink starts
// where the small text above and below starts.
const digitInset = (digits) => (digits.startsWith("1") ? -3 : -1)

// Trim a line of text to its capital height and baseline, where supported.
const trimmed = "[text-box:trim-both_cap_alphabetic]"
// A trimmed line that also truncates would clip its own descenders (the tail
// of a "y", a comma), because they now hang below its box. Give the clip area
// 4px of room underneath and take it back with a margin so nothing moves.
const trimmedClip = `${trimmed} supports-[text-box:trim-both_cap_alphabetic]:-mb-1 supports-[text-box:trim-both_cap_alphabetic]:pb-1`

const row = "flex h-11 w-full items-center rounded-full text-[16px] font-medium transition-colors"

// Hover is a whisper, selection is a statement. A hovered row only warms its
// text to full strength over a faint tint of the accent (`now`: petrol or
// aqua, so it reads as the theme's colour and not as grey; plain ink in Ghost
// mode), so hovering never looks like a second selection, and rows stand 8px
// apart so the tint never touches the selected pill. Icon buttons get the
// same tint as a small disc behind the glyph instead of a grey square.
const rowHover = "text-muted-foreground hover:bg-now/[0.1] hover:text-foreground active:bg-now/[0.16]"
const iconButton = "group text-muted-foreground transition-colors hover:text-foreground"
const iconDisc =
  "flex h-8 w-8 items-center justify-center rounded-full transition-colors group-hover:bg-now/[0.12] group-active:bg-now/[0.2]"
const iconCell = "flex h-11 w-11 shrink-0 items-center justify-center"

// Desktop: a floating panel that narrows to icons.
export function Sidebar({ className }) {
  const [collapsed, setCollapsed] = useState(readCollapsed)
  const { theme, setTheme } = useTheme()
  const now = useNow()
  const { digits, period } = clockParts(now)
  const { city, place, coordinates } = useViewerPlace()
  const hasPhoto = Boolean(city)
  const minutes = now.getHours() * 60 + now.getMinutes()
  const activeTheme = themes.find((item) => item.id === theme) || themes[2]
  const nextTheme = nextOf(activeTheme.id)
  const [groupRef, thumb] = useThumb(activeTheme.id)
  const radioRefs = useRef([])

  // A radio group is one stop for Tab; arrows move the choice (and apply it).
  const onRadioKeyDown = (event) => {
    const steps = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }
    const current = themes.indexOf(activeTheme)
    let index
    if (event.key in steps) index = (current + steps[event.key] + themes.length) % themes.length
    else if (event.key === "Home") index = 0
    else if (event.key === "End") index = themes.length - 1
    else return
    event.preventDefault()
    setTheme(themes[index].id)
    if (radioRefs.current[index]) radioRefs.current[index].focus()
  }

  const toggleCollapsed = () => {
    setCollapsed((value) => {
      try {
        localStorage.setItem(collapsedKey, value ? "0" : "1")
      } catch (e) {
        // Not remembered; still collapses for this visit.
      }
      return !value
    })
  }

  return (
    <aside
      className={cn("hidden h-full shrink-0 py-3 pl-3 md:block", className)}
      style={{ width: collapsed ? 82 : 252, transition: `width ${MOVE}ms ${TRAVEL}` }}
    >
      <div className="flex h-full flex-col overflow-hidden rounded-[20px] border border-tile-line bg-surface p-3">
        {/*
          Logo and name lead the panel; the control that folds it closes the
          row. Folded, there is room for one thing, and it is the logo: point
          at it (or focus it) and it turns into the control that opens the
          panel again.
        */}
        <div className="relative flex h-11 items-center">
          <button
            type="button"
            onClick={toggleCollapsed}
            disabled={!collapsed}
            aria-label="Expand sidebar"
            aria-hidden={collapsed ? undefined : true}
            data-tip={collapsed ? "Expand sidebar" : undefined}
            data-tip-side="right"
            className={cn(iconCell, "group/logo relative rounded-full", collapsed ? "text-muted-foreground hover:text-foreground" : "cursor-default")}
          >
            <img
              src="/favicon.svg"
              alt=""
              width="22"
              height="22"
              className={cn("transition-opacity", collapsed && "group-hover/logo:opacity-0 group-focus-visible/logo:opacity-0")}
            />
            <span
              aria-hidden="true"
              className={cn(
                "absolute inset-0 flex items-center justify-center opacity-0 transition-opacity",
                collapsed && "group-hover/logo:opacity-100 group-focus-visible/logo:opacity-100"
              )}
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-now/[0.12]">
                <PanelLeft {...utilityIcon} />
              </span>
            </span>
          </button>
          <span translate="no" className={cn(label(collapsed), "-ml-1 text-[16px] font-medium tracking-[-0.01em]")}>
            Teamline
          </span>
          <button
            type="button"
            onClick={toggleCollapsed}
            tabIndex={collapsed ? -1 : undefined}
            aria-label="Collapse sidebar"
            aria-hidden={collapsed ? true : undefined}
            data-tip={collapsed ? undefined : "Collapse sidebar"}
            data-tip-side="bottom"
            className={cn(iconCell, iconButton, "absolute right-0 top-0 rounded-full transition-opacity", collapsed && "pointer-events-none opacity-0")}
          >
            <span className={iconDisc}>
              <PanelLeft aria-hidden="true" {...utilityIcon} />
            </span>
          </button>
        </div>

        <nav aria-label="Main" className="mt-3 space-y-2">
          {menuItems.map((item) => (
            <NavLink
              key={item.href}
              to={item.href}
              aria-label={item.title}
              data-tip={collapsed ? item.title : undefined}
              data-tip-side="right"
              className={({ isActive }) =>
                cn(
                  row,
                  // The page you are on is a quiet pill: the page's own
                  // ground with a hairline, like a key held down. No accent.
                  isActive ? "bg-background text-foreground ring-1 ring-inset ring-border" : rowHover
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span className={iconCell}>
                    <Glyph name={item.glyph} size={16} />
                  </span>
                  <span aria-hidden="true" className={label(collapsed)}>
                    {item.title}
                  </span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* The top of a globe behind the clock, your own place picked out on it. */}
        <SideArt coordinates={coordinates} className={cn(label(collapsed), "-mx-3 mt-3")} />

        <div className="mt-auto">
          {/* Your own clock, on every page. */}
          <div className="relative h-[112px]">
            {/*
              Expanded: the city's code, in dither, is a square exactly as tall
              as the three lines beside it. The place sits level with its top edge, the date
              with its bottom edge, and the time, the one large thing, between.
              Without a known city the text keeps the labels' left edge.
            */}
            <div
              aria-hidden={collapsed ? true : undefined}
              className={cn(label(collapsed), "absolute inset-x-0 bottom-3 flex items-stretch gap-3", !hasPhoto && "pl-[14px]")}
            >
              {hasPhoto && <CityCode code={shortPlace(city)} minutes={minutes} size={72} />}
              {/*
                Aligned on the ink, not the line boxes. Each line's box is
                trimmed to its capital height and baseline (`trimmed`), so the
                place's capitals sit 5px inside the tile's top edge, the date's
                baseline 5px inside its bottom edge (level edges made the text
                look taller than the rounded tile), and the two gaps around the
                time are equal. The large numerals are pulled left by their first
                digit's side bearing so all three lines share one left edge. Browsers without
                text-box trimming fall back to 3px of padding.
              */}
              <div className="flex h-[72px] min-w-0 flex-1 flex-col justify-between py-2 supports-[text-box:trim-both_cap_alphabetic]:py-[5px]">
                <p className={cn("truncate text-[12px] leading-none text-muted-foreground", trimmedClip)} data-tip={`Your time in ${place}`}>
                  <span className="sr-only">Your time in </span>
                  {place}
                </p>
                <p className={cn("flex items-baseline gap-1 leading-none", trimmed)} style={{ marginLeft: digitInset(digits) }}>
                  <span className="time-numerals text-[32px] font-light tracking-[-0.02em]">{digits}</span>
                  {period && <span className="text-[12px] font-medium">{period}</span>}
                </p>
                <p className={cn("truncate text-[12px] leading-none text-muted-foreground", trimmedClip)}>{dateFormat.format(now)}</p>
              </div>
            </div>
            <div
              aria-hidden={collapsed ? undefined : true}
              className={cn(
                "absolute bottom-3 left-0 w-11 text-center transition-opacity",
                collapsed ? "opacity-100 delay-150" : "pointer-events-none opacity-0"
              )}
            >
              {/* Collapsed: the city in short, then the time. */}
              {city && (
                <p translate="no" className="mb-1.5 text-[12px] font-medium leading-none tracking-[0.04em] text-muted-foreground">
                  {shortPlace(city)}
                </p>
              )}
              <p className="time-numerals text-[12px] font-medium leading-none">{digits}</p>
              {period && <p className="mt-1 text-[12px] font-medium leading-none text-muted-foreground">{period}</p>}
            </div>
          </div>

          <div className="relative h-11">
            {/* Expanded: all three choices, as the same ink pill as the app's other switches. */}
            <div
              ref={groupRef}
              role="radiogroup"
              aria-label="Appearance"
              inert={collapsed}
              onKeyDown={onRadioKeyDown}
              // Always as wide as the open panel's inside (252 less its 12px
              // margin, border and padding), so collapsing only covers it:
              // the choices and the thumb never squeeze and never travel.
              className={cn(label(collapsed), "absolute left-0 top-0 flex h-11 w-[214px] items-stretch gap-0.5 rounded-full border border-tile-line p-[3px]")}
            >
              {/* One thumb slides to the choice. */}
              <span
                aria-hidden="true"
                className="absolute left-0 top-0 rounded-full bg-ink"
                style={thumb}
              />
              {themes.map((item, index) => {
                const selected = item.id === activeTheme.id
                return (
                  <button
                    key={item.id}
                    ref={(node) => {
                      radioRefs.current[index] = node
                    }}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={item.label}
                    tabIndex={selected ? 0 : -1}
                    data-active={selected}
                    data-tip={item.label}
                    onClick={() => setTheme(item.id)}
                    className={cn(
                      "relative flex flex-1 items-center justify-center rounded-full transition-colors",
                      selected ? "text-ink-foreground" : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <item.icon aria-hidden="true" {...utilityIcon} fill="currentColor" />
                  </button>
                )
              })}
            </div>
            {/* Collapsed: one button that steps through them. */}
            <button
              type="button"
              inert={!collapsed}
              aria-label={`Appearance: ${activeTheme.label}. Switch to ${nextTheme.label}`}
              data-tip={collapsed ? `Appearance: ${activeTheme.label}` : undefined}
              data-tip-side="right"
              onClick={() => setTheme(nextTheme.id)}
              className={cn(
                iconCell,
                "group absolute left-0 top-0 rounded-full text-muted-foreground transition-[opacity,color] hover:text-foreground",
                collapsed ? "opacity-100 delay-150" : "pointer-events-none opacity-0"
              )}
            >
              <span className={iconDisc}>
                <AppearanceGlyph theme={activeTheme.id} />
              </span>
            </button>
          </div>
        </div>
      </div>
    </aside>
  )
}

// Phone: the same destinations as a bottom tab bar, the way Clock does it.
export function TabBar() {
  return (
    <nav
      aria-label="Main"
      className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-border/60 bg-surface md:hidden"
    >
      <div className="flex h-[52px] items-stretch">
        {menuItems.map((item) => (
          <NavLink
            key={item.href}
            to={item.href}
            className={({ isActive }) =>
              cn(
                "flex flex-1 flex-col items-center justify-center gap-0.5 text-[12px] font-medium -outline-offset-2",
                isActive ? "text-foreground" : "text-muted-foreground"
              )
            }
          >
            <Glyph name={item.glyph} size={22} />
            {item.title}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}

// Phone: the app's name and the appearance switch, above the page. Tabs are
// for destinations, so the switch does not live in the tab bar. Like the
// collapsed sidebar's button, it steps through all three choices, so "Ghost
// mode" can be chosen again.
export function MobileBar() {
  const { theme, setTheme } = useTheme()
  const { setSlot } = useBar()
  const active = themes.find((item) => item.id === theme) || themes[2]
  const next = nextOf(active.id)
  const [scrolled, setScrolled] = useState(false)

  // Once the page has moved under it, the bar draws its lower edge.
  useEffect(() => {
    const main = document.getElementById("main")
    if (!main) return undefined
    const onScroll = () => setScrolled(main.scrollTop > 4)
    onScroll()
    main.addEventListener("scroll", onScroll, { passive: true })
    return () => main.removeEventListener("scroll", onScroll)
  }, [])

  return (
    // It stays at the top of the screen while the page scrolls under it. The
    // negative margins take it out to the screen's edges and over the page's
    // top padding, so nothing shows beside or above it.
    <div
      className={cn(
        // Three columns, the outer two equal: the middle is centred on the
        // screen, and only gives way sideways when it is too wide for that.
        "sticky top-0 z-40 -mx-4 -mt-3 mb-2.5 grid grid-cols-[minmax(max-content,1fr)_auto_minmax(max-content,1fr)] items-center border-b bg-background px-4 transition-colors sm:-mx-6 sm:px-6 md:hidden",
        scrolled ? "border-border/60" : "border-transparent"
      )}
      style={{ height: BAR_HEIGHT }}
    >
      <span translate="no" className="flex shrink-0 items-center text-[16px] font-medium tracking-[-0.01em]">
        <img src="/favicon.svg" alt="" width="22" height="22" className="mr-2" />
        Teamline
      </span>
      {/* The middle: what the page is about, handed over by its `BarInfo`. */}
      <span ref={setSlot} className="flex h-full min-w-0 items-center justify-center px-2.5 text-[16px] font-medium" />
      <button
        type="button"
        aria-label={`Appearance: ${active.label}. Switch to ${next.label}`}
        onClick={() => setTheme(next.id)}
        className="hit-target -mr-2 flex h-10 w-10 items-center justify-center justify-self-end rounded-full text-muted-foreground transition-colors hover:bg-now/[0.12] hover:text-foreground active:bg-now/[0.2]"
      >
        <AppearanceGlyph theme={active.id} size={18} />
      </button>
    </div>
  )
}

// Phone: your own clock, the sidebar's foot brought over as the page's last
// section. Its title says whose time it is, as "Teammates" and "Team map"
// name theirs. In the card: the city code, place, time and date on the left;
// the top of the globe, your place marked on it, rising from the lower right.
export function PhoneClock({ className }) {
  const now = useNow()
  const { digits, period } = clockParts(now)
  const { city, place, coordinates } = useViewerPlace()
  const minutes = now.getHours() * 60 + now.getMinutes()
  return (
    <section aria-labelledby="your-time-heading" className={cn("space-y-3 md:hidden", className)}>
      <div className="flex">
        <SectionTitle id="your-time-heading">Your time</SectionTitle>
      </div>
      <div className="tile relative flex h-[124px] items-center gap-4 overflow-hidden rounded-2xl border border-tile-line bg-surface px-4">
        <SideArt coordinates={coordinates} className="pointer-events-none absolute -right-24 bottom-0 origin-bottom scale-[1.18]" />
        {city && <CityCode code={shortPlace(city)} minutes={minutes} size={86} className="relative" />}
        <div className="relative flex h-[86px] min-w-0 flex-col justify-between py-1">
          <p className="truncate text-[16px] leading-tight text-muted-foreground">{place}</p>
          <p className="flex items-baseline gap-1 leading-none">
            <span className="time-numerals text-[32px] font-light tracking-[-0.02em]">{digits}</span>
            {period && <span className="text-[12px] font-medium">{period}</span>}
          </p>
          <p className="truncate text-[16px] leading-tight text-muted-foreground">{dateFormat.format(now)}</p>
        </div>
      </div>
    </section>
  )
}
