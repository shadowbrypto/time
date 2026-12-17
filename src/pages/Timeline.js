import { useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { teammates } from "../data/teammates"
import { cn } from "../lib/utils"
import {
  clockParts,
  describeDayShift,
  describeTeammate,
  formatClock,
  listNames,
  minutesUntil,
  surfaceFor,
  useNow,
  zoneName,
  zoneOffset,
} from "../lib/time"
import { Globe, Users } from "lucide-react"
import { Avatar } from "../components/avatar"
import { utilityIcon } from "../components/icons"
import { BarInfo } from "../components/bar-info"
import { ContactHandle } from "../components/contact-handle"
import { MOVE, Swap, TRAVEL, useThumb } from "../components/motion"
import { Place, RoleTag } from "../components/meta-line"
import { OthersWord, othersLine } from "../components/others-list"
import { PresenceSummary } from "../components/presence"
import { TeammateTile } from "../components/teammate-tile"
import { SectionTitle } from "../components/section-title"
import { ZoneMap } from "../components/zone-map"
import WorldMap from "../components/WorldMap"

// Order for the "By role" view.
const hierarchyOrder = {
  "Founder": 1,
  "COO": 2,
  "Operations & PM": 3,
  "Art Director": 4,
  "UI/UX Designer": 5,
  "Dashboard Guy": 6,
  "BD": 7,
  "PR": 8,
  "Support": 9,
}

const byName = (a, b) => a.name.localeCompare(b.name)

const byHierarchy = (a, b) => {
  const order = (hierarchyOrder[a.role] || 999) - (hierarchyOrder[b.role] || 999)
  return order !== 0 ? order : byName(a, b)
}

const views = [
  { id: "role", label: "By role", short: "Roles", icon: Users },
  { id: "time", label: "By time zone", short: "Time zones", icon: Globe },
]

const pillOption = "flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[12px] font-medium"

function PillLabel({ view, count }) {
  const Mark = view.icon
  return (
    <>
      {/* On the narrowest phones the names alone fit beside the title. */}
      <span className="flex max-[359px]:hidden">
        <Mark {...utilityIcon} size={14} aria-hidden="true" />
      </span>
      {view.short}
      {/* A size down: digits stand as tall as capitals, so at the label's size the count looked the larger of the two.
          Left out on a phone, so the switch fits beside the section title. */}
      <span className="time-numerals text-[12px] font-normal opacity-60 max-sm:hidden">{count}</span>
    </>
  )
}

// One thumb slides between the options; only its position moves, so a theme
// change recolours it together with the page.
function ViewSwitch({ value, onChange, counts }) {
  const [groupRef, thumb, thumbBox, thumbTravels] = useThumb(value)

  // The same ink pill as the map's filter: icon, name and how many groups.
  return (
    <div
      ref={groupRef}
      role="group"
      aria-label="Arrange teammates"
      className="tile relative inline-flex shrink-0 rounded-full border border-tile-line bg-surface p-[3px]"
    >
      {views.map((view) => (
        <button
          key={view.id}
          type="button"
          aria-pressed={value === view.id}
          data-active={value === view.id}
          onClick={() => onChange(view.id)}
          className={cn(pillOption, "hit-target text-muted-foreground transition-colors hover:text-foreground")}
        >
          <PillLabel view={view} count={counts[view.id]} />
        </button>
      ))}
      <span aria-hidden="true" className="pointer-events-none absolute left-0 top-0 rounded-full bg-ink" style={thumb} />
      {thumbBox && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex p-[3px] text-ink-foreground"
          style={{
            clipPath: `inset(${thumbBox.y}px ${thumbBox.groupW - thumbBox.x - thumbBox.w}px ${thumbBox.groupH - thumbBox.y - thumbBox.h}px ${thumbBox.x}px round 999px)`,
            transition: thumbTravels ? `clip-path ${MOVE}ms ${TRAVEL}` : "none",
          }}
        >
          {views.map((view) => (
            <span key={view.id} className={pillOption}>
              <PillLabel view={view} count={counts[view.id]} />
            </span>
          ))}
        </span>
      )}
    </div>
  )
}

// The answer first, in people's names: who you can reach now, and who is next.
function verdictFor(people, now) {
  const ordered = [...people].sort((a, b) => byHierarchy(a.teammate, b.teammate))
  const working = ordered.filter((person) => person.working)
  const off = ordered.filter((person) => !person.working)
  const at = (minutes) => formatClock(new Date(now.getTime() + minutes * 60000))
  const names = (list) => listNames(list.map((person) => person.teammate.name))

  // Everyone who reaches the start (or end) of their day soonest, together.
  const soonest = (list, edge) => {
    const waits = list.map((person) => ({ person, wait: minutesUntil(person.teammate, person.minutes, edge) }))
    const wait = Math.min(...waits.map((item) => item.wait))
    return { wait, who: waits.filter((item) => item.wait === wait).map((item) => item.person) }
  }
  const verb = (who, one, many) => (who.length === 1 ? one : many)

  if (working.length === 0) {
    const next = soonest(off, "start")
    return {
      headline: "Everyone is off right now",
      detail: `${names(next.who)} ${verb(next.who, "starts", "start")} first, at ${at(next.wait)} your time.`,
    }
  }
  if (off.length === 0) {
    const next = soonest(working, "end")
    return {
      headline: "Everyone is at work",
      detail: `${names(next.who)} ${verb(next.who, "finishes", "finish")} first, at ${at(next.wait)} your time.`,
    }
  }
  const next = soonest(off, "start")
  return {
    // The people folded into "N others" (see `listNames`), for the headline to show.
    others: working.length > 3 ? working.slice(2).map((person) => person.teammate) : [],
    headline: `${names(working)} ${verb(working, "is", "are")} at work`,
    detail: `${names(next.who)} ${verb(next.who, "starts", "start")} next, at ${at(next.wait)} your time.`,
  }
}

function Timeline() {
  const now = useNow()
  const [searchParams, setSearchParams] = useSearchParams()
  const view = searchParams.get("view") === "time" ? "time" : "role"

  // Other state in the URL (the map's filter) stays as it is.
  const setView = (next) => {
    setSearchParams(
      (current) => {
        const params = new URLSearchParams(current)
        if (next === "time") params.set("view", "time")
        else params.delete("view")
        return params
      },
      { replace: true }
    )
  }

  useEffect(() => {
    document.title = "Timeline – Teamline"
  }, [])

  const people = useMemo(
    () => teammates.map((teammate) => ({ teammate, ...describeTeammate(teammate, now) })),
    [now]
  )


  const sorted = useMemo(() => [...people].sort((a, b) => byHierarchy(a.teammate, b.teammate)), [people])

  // One group per time zone, earliest local time first. People in Paris,
  // Berlin and Warsaw share Central European Time; South Africa and Bulgaria
  // have the same clock today but are different zones, so they stay apart.
  const groups = useMemo(() => {
    const byZone = new Map()
    people.forEach((person) => {
      const name = zoneName(person.teammate.timezone, now)
      if (!byZone.has(name)) byZone.set(name, [])
      byZone.get(name).push(person)
    })
    return [...byZone.entries()]
      .map(([name, members]) => {
        const first = members[0]
        const day = describeDayShift(first.dayShift)
        return {
          key: name,
          name,
          offset: first.offset,
          clock: clockParts(first.local),
          minutes: first.minutes,
          surface: surfaceFor(first.minutes),
          working: members.some((person) => person.working),
          detail: [zoneOffset(first.teammate.timezone, now), day].filter(Boolean).join(", "),
          people: members.sort((x, y) => byName(x.teammate, y.teammate)),
        }
      })
      .sort((x, y) => x.offset - y.offset || x.name.localeCompare(y.name))
  }, [people, now])

  const working = sorted.filter((person) => person.working).map((person) => person.teammate)
  const headerRef = useRef(null)
  const { headline, detail, others = [] } = useMemo(() => verdictFor(people, now), [people, now])
  // Whether "N others" is being asked about; only while there are others to name.
  const [asking, setAsking] = useState(false)
  const naming = asking && others.length > 0

  return (
    <div className="space-y-8">
      {/* Phone: once this block has scrolled away, the top bar keeps the count. */}
      <BarInfo anchor={headerRef}>
        {working.length > 0 && <span className="h-2 w-2 rounded-full bg-positive" />}
        <span>
          <span className="time-numerals">{working.length}</span> working
        </span>
      </BarInfo>
      <header ref={headerRef} className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between lg:gap-8">
        <div>
          {/* The headline changes as people start and finish, so it is announced. */}
          <h1
            tabIndex={-1}
            aria-live="polite"
            aria-atomic="true"
            className="text-[32px] font-medium leading-[1.15] tracking-[-0.022em] outline-none"
          >
            {/* "N others" opens onto the people it stands for. */}
            {others.length === 0
              ? headline
              : headline.split(/(\d+ others)/).map((part, index) =>
                  index === 1 ? (
                    <OthersWord key="others" people={others} open={naming} onOpenChange={setAsking}>
                      {part}
                    </OthersWord>
                  ) : (
                    part
                  )
                )}
          </h1>
          {/* The line under the headline says what comes next; asked "who?",
              it gives way to the names (the words above already read them out). */}
          <Swap id={naming ? "names" : "detail"} easeHeight className="mt-2">
            {naming ? <p aria-hidden="true">{othersLine(others)}</p> : <p className="text-muted-foreground">{detail}</p>}
          </Swap>
        </div>
        <PresenceSummary working={working} off={[]} />
      </header>

      <section className="space-y-3">
        <div className="flex">
          <SectionTitle>Team map</SectionTitle>
        </div>
        <WorldMap now={now} people={people} />
      </section>

      <section aria-labelledby="teammates-heading" className="space-y-4">
        {/* A titled row, as "People" and "Time" are on the Scheduler and "Team
            map" is below: the title on the left, how it is arranged on the right. */}
        <div className="flex items-center justify-between gap-3">
          <SectionTitle id="teammates-heading">Teammates</SectionTitle>
          <ViewSwitch
            value={view}
            onChange={setView}
            counts={{ role: new Set(people.map((person) => person.teammate.role)).size, time: groups.length }}
          />
        </div>

        <Swap id={view} easeHeight>
          {view === "role" ? (
            // As many columns as fit at 300px or more: one beside an open
            // sidebar on a small laptop, three on a wide screen.
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(300px,100%),1fr))] gap-2.5">
              {sorted.map(({ teammate, ...time }) => (
                <TeammateTile key={teammate.id} teammate={teammate} {...time} />
              ))}
            </ul>
          ) : (
            // One tile per time zone, in a grid, earliest local time first.
            // Two clearly different parts. The head is the world in dither on
            // the colour of that zone's sky right now, with dots gathering
            // where the zone's people are; its name and time sit on the dark
            // foot of it. The body
            // is plain: the people in it, each on two lines (name and place,
            // then handle and role).
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(340px,100%),1fr))] items-start gap-3">
              {groups.map((group) => (
                <li key={group.key} className="tile overflow-hidden rounded-2xl border border-tile-line bg-surface">
                  <div className="relative h-[128px] text-white">
                    <ZoneMap
                      minutes={group.minutes}
                      timezones={group.people.map(({ teammate }) => teammate.timezone)}
                      className="absolute inset-0 h-full w-full"
                    />
                    <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 px-4 pb-3">
                      <div className="min-w-0">
                        <h3 className="truncate text-[16px] font-medium leading-tight">{group.name}</h3>
                        <p className="time-numerals mt-0.5 truncate text-[12px] leading-tight text-white/75">{group.detail}</p>
                      </div>
                      <p className="flex shrink-0 items-baseline gap-1 leading-none">
                        <span className="time-numerals text-[32px] font-light tracking-[-0.02em]">{group.clock.digits}</span>
                        {group.clock.period && <span className="text-[12px] font-medium">{group.clock.period}</span>}
                        <span className="sr-only">{group.working ? ", in working hours" : ", off hours"}</span>
                      </p>
                    </div>
                  </div>
                  {/* People in one zone are parted by a hairline that starts at
                      the text, not under the photo, as a system list does. */}
                  <ul className="flex min-w-0 flex-col px-4 py-1">
                    {group.people.map(({ teammate }) => (
                      <li
                        key={teammate.id}
                        className="relative flex min-w-0 items-center gap-3 py-3 before:absolute before:left-[52px] before:right-0 before:top-0 before:h-px before:bg-border first:before:hidden"
                      >
                        {/* Photo, name and handle are set exactly as on a
                            teammate card, so the two views match. */}
                        <Avatar teammate={teammate} size={40} />
                        <div className="min-w-0 flex-1">
                          <h4 translate="no" className="truncate text-[16px] font-medium leading-tight">
                            {teammate.name}
                          </h4>
                          <ContactHandle teammate={teammate} className="mt-0.5 text-muted-foreground" />
                        </div>
                        <div className="flex min-w-0 shrink-0 flex-col items-end gap-1.5">
                          <Place place={teammate.timezoneDisplay} className="text-[12px] leading-tight text-muted-foreground" />
                          <RoleTag role={teammate.role} className="text-muted-foreground" />
                        </div>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </Swap>
      </section>
    </div>
  )
}

export default Timeline;
