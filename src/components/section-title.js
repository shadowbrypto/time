import { cn } from "../lib/utils"

// A block of the app's dither, as the mark that opens a section.
const checker = {
  backgroundImage: "conic-gradient(currentColor 25%, transparent 0 50%, currentColor 0 75%, transparent 0)",
  backgroundSize: "4px 4px",
}

/*
  The title of a section of a page ("Teammates", "Team map", "Time"): a dither
  tick, the name in small spaced capitals, then a hairline that runs to
  whatever shares the row, or to the row's end. Give it a flex row to sit in.
*/
export function SectionTitle({ id, children, className }) {
  return (
    <div className={cn("flex min-w-0 flex-1 items-center gap-2.5", className)}>
      <span aria-hidden="true" className="h-3 w-2 shrink-0 opacity-70" style={checker} />
      <h2 id={id} className="shrink-0 text-[12px] font-semibold uppercase tracking-[0.09em]">
        {children}
      </h2>
      <span aria-hidden="true" className="ml-0.5 h-px min-w-0 flex-1 bg-tile-line" />
    </div>
  )
}
