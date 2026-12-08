import {
  Briefcase,
  Crown,
  Headphones,
  KanbanSquare,
  LayoutDashboard,
  MapPin,
  Megaphone,
  Newspaper,
  Palette,
  PenTool,
} from "lucide-react"
import { cn } from "../lib/utils"

// What a teammate does and where they are, each marked so it reads as what it
// is and not as loose text: the role is a tag with its own icon, the place a
// line led by a pin. Icons are lucide (the project's pack) at one absolute
// stroke, in the colour of the text they sit beside; no per-role colours.
const icon = { strokeWidth: 1.5, absoluteStrokeWidth: true, "aria-hidden": true, className: "shrink-0" }

// A role without an entry here gets the briefcase.
const roleIcons = {
  Founder: Crown,
  "Operations & PM": KanbanSquare,
  "Art Director": Palette,
  "UI/UX Designer": PenTool,
  BD: Briefcase,
  "Dashboard Guy": LayoutDashboard,
  PR: Newspaper,
  "Marketing Team": Megaphone,
  Support: Headphones,
}

// The fill is a tint of the text colour, so the tag sits on any time-of-day
// surface without a colour of its own. The label keeps a full 16px line so
// descenders are not clipped, and one pixel under it balances the ink, which
// otherwise sits low in the pill.
// `size="sm"` is the same tag a step smaller, for dense surfaces such as the
// map's hover card, where the full one would outweigh the name above it.
export function RoleTag({ role, as: Tag = "p", size, className }) {
  const Mark = roleIcons[role] || Briefcase
  const small = size === "sm"
  return (
    <Tag
      className={cn(
        "inline-flex min-w-0 max-w-full items-center rounded-full bg-[color-mix(in_oklab,currentColor_11%,transparent)] pb-px font-medium",
        small ? "h-5 gap-[3px] px-1.5 text-[11px] leading-[14px]" : "h-6 gap-1 px-2 text-[12px] leading-4",
        className
      )}
    >
      <Mark {...icon} size={small ? 11 : 12} />
      <span className="truncate">{role}</span>
    </Tag>
  )
}

// The place leads in the card's main ink (`strong`). `detail` is a short note
// in brackets after it, such as the hours they are ahead or behind ("+3h");
// `tip` says the same in full words, as a tooltip and for screen readers.
export function Place({ place, detail, tip, strong, className }) {
  return (
    <p className={cn("flex shrink-0 items-center gap-1", className)}>
      <MapPin {...icon} size={14} />
      <span className={cn(strong && "font-medium", strong)}>{place}</span>
      {detail && (
        <span data-tip={tip} className="time-numerals">
          <span aria-hidden={tip ? "true" : undefined}>({detail})</span>
          {tip && <span className="sr-only">, {tip}</span>}
        </span>
      )}
    </p>
  )
}
