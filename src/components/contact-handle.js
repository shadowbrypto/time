import { useEffect, useState } from "react"
import { cn } from "../lib/utils"

const X_PATH =
  "M714.163 519.284 1160.89 0h-105.86L667.137 450.887 357.328 0H0l468.492 681.821L0 1226.37h105.866l409.625-476.152 327.181 476.152H1200L714.137 519.284h.026ZM569.165 687.828l-47.468-67.894-377.686-540.24h162.604l304.797 435.991 47.468 67.894 396.2 566.721H892.476L569.165 687.854v-.026Z"

// The X mark is a single glyph that is black or white depending on its
// ground, so it is drawn in the text colour. The others keep their colours.
function XMark({ size }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 1200 1227" className="shrink-0 p-px">
      <path fill="currentColor" d={X_PATH} />
    </svg>
  )
}

function ImageMark({ src, size }) {
  return <img src={src} alt="" width={size} height={size} draggable={false} className="shrink-0" />
}

const platforms = {
  telegram: {
    label: "Telegram",
    mark: (size) => <ImageMark src="/assets/brands/telegram.svg" size={size} />,
  },
  twitter: {
    label: "X",
    mark: (size) => <XMark size={size} />,
  },
  slack: {
    label: "Slack",
    mark: (size) => <ImageMark src="/assets/brands/slack.svg" size={size} />,
  },
}

const platformOf = (teammate) => (teammate.contact ? platforms[teammate.contact.platform] : null)

// The platform's own mark, bare, then the handle with its "@": the mark leads
// the line the way the pin leads the place.
const base =
  "hit-target inline-flex max-w-full items-center gap-1 rounded-[4px] text-[12px] underline-offset-2 hover:underline"

// What the tooltip says in place of its label once the handle is pressed.
const notes = {
  copied: "Copied",
  failed: "Couldn’t copy",
}

// A teammate's preferred way to be reached. Whatever the platform, the handle
// is a button that copies itself: its tooltip names what it is ("Telegram
// handle") and, on a press, the same tooltip says "Copied" (or that it
// couldn't) for a moment. The handle itself never changes, so nothing moves.
export function ContactHandle({ teammate, className }) {
  const [status, setStatus] = useState("idle")
  const contact = teammate.contact
  const platform = platformOf(teammate)

  useEffect(() => {
    if (status === "idle") return undefined
    const timer = setTimeout(() => setStatus("idle"), status === "failed" ? 2600 : 1600)
    return () => clearTimeout(timer)
  }, [status])

  if (!platform) return null

  const handle = `@${contact.handle}`

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(handle)
      setStatus("copied")
    } catch (e) {
      // Blocked: say so; the handle is still there to select by hand.
      setStatus("failed")
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={copy}
        aria-label={`Copy ${teammate.name}’s ${platform.label} handle, ${handle}`}
        data-tip={`${platform.label} handle`}
        data-tip-note={notes[status]}
        data-tip-stays=""
        className={cn(base, className)}
      >
        {platform.mark(12)}
        <span translate="no" className="truncate">
          {handle}
        </span>
      </button>
      <span role="status" className="sr-only">
        {status === "copied" && `Copied ${handle}`}
        {status === "failed" && `Couldn’t copy ${handle}. Select it to copy it by hand.`}
      </span>
    </>
  )
}
