# Design taste, as read from Teamline

A portrait of the design choices in this repository, written so it can be held against other apps. It is a reading of one app, not a rulebook: where the same choice shows up elsewhere, it is taste; where it does not, it was a decision for this product.

Each principle carries a source tag:

- **[said]** — the owner asked for it, or rejected the opposite, in so many words.
- **[built]** — it is in the code and survived review, but nobody argued for it out loud. Treat these as candidates until another app confirms them.

Exact values are listed at the end, apart from the principles, because values belong to this product and principles should travel.

## The short version

1. One strong reference, followed all the way through (here: Apple World Clock).
2. Colour is information. Two signal colours, each with one meaning; everything else is ink and grey.
3. Chrome is earned. No ring, border, dot or sentence stays unless it tells the user something they do not already have.
4. Nothing pops, and nothing is replaced when it could change in place.
5. Lead with the answer in plain words; put the key fact where the user's eye already is.
6. One signature texture (dither) used everywhere a graphic is needed, instead of several styles.
7. A phone gets its own layout, never the desktop one squeezed.
8. Icons come from a designed set. They are never drawn by hand.

## 1. One reference, followed through

- **[built]** The whole app takes one look as its standard: system font, large light numerals for times, surfaces whose lightness means something. Choices are checked against that look, not invented case by case.
- **[built]** Where the reference has a convention, the app uses it (filled system-style glyphs for navigation, a segmented control with a sliding thumb, a tab bar on a phone).
- **Cross-check:** can you name the single reference for the app in one phrase? If two screens seem to come from different products, this principle is being broken.

## 2. Colour is information

- **[said]** A theme can be built from one accent hue: Light and Dark here are shades of petrol, each designed separately rather than one inverted into the other; System stays neutral.
- **[built]** The accent (petrol in Light and Dark; the System theme is pure black and white and uses its ink instead) means "now" and "what you picked", nothing else. Green means "in working hours", nothing else. Someone off gets the same dot in grey.
- **[said]** A status mark must not repeat itself or sit where it has no job: the grey dot beside the time in the map's hover card was removed as "not the right design standard", because the pin already says it.
- **[built]** No per-role colours, no decorative gradients, no emoji as icons. The older version of the app had coloured role badges; the redesign removed them.
- **[built]** A surface's lightness is data: a teammate's card is the time of day where they are (night, dawn or dusk, day).
- **[said]** Contrast is not optional. Name labels that were hard to tell from the background were rejected; the answer was the strongest pairing the system has, a solid ink pill with background-coloured text.
- **Cross-check:** for every colour on a screen, ask what it means. If the answer is "it looks nice", or if one colour means two things, it does not match.

## 3. Chrome is earned

- **[said]** Given a choice between an icon in a ring and the bare icon, the bare icon won ("remove the ring, just the panel"). A chevron for collapsing was rejected in favour of a glyph that shows the thing itself (a panel).
- **[said]** A focus ring on a headline, which is not a control, was treated as a defect and removed. Controls keep theirs.
- **[said]** Do not say a thing twice: the "It's 6:53 in …" line was cut from the phone header because the "Your time" card at the bottom already says it.
- **[said]** Tooltips are short labels, not sentences: "Telegram handle", "Slack handle", "X handle", and no more.
- **[built]** Borders are hairlines; depth comes from a step in surface lightness, not from shadows. Shadows appear only on things that float over the page (tooltip, hover card, name pills), and inset 1px lines do the rest.
- **[built]** Controls that sit side by side share one size, so a row of them reads as one set. A mismatch in the collapsed sidebar was reported as a fault **[said]**.
- **Cross-check:** cover any border, ring, dot or line of helper text with a finger. If nothing is lost, it should not be there.

## 4. Motion: nothing pops, and things change in place

- **[said]** An element that already exists must not be replaced by a new one. The handle's tooltip turns into "Copied" as the same bubble; a second bubble appearing was rejected twice.
- **[said]** An animation must start from where the thing really was. The theme switch sliding in from the middle when the sidebar opened was a defect; it should simply be in its place.
- **[said]** Motion must never cost legibility, and an answer should not cover the page: a fan of names round "5 others" was tried, then replaced by the line under the headline giving way to the names.
- **[said]** Scroll-linked changes are smooth and use "the proper animations": the phone's top bar brings its key fact in with a short fade and rise, and takes it out faster.
- **[built]** One motion scale for the whole app: two curves (one for travelling and resizing, one for appearing and colour) and three lengths (appear, move, leave). Leaving is quicker than arriving. No new numbers are added per component.
- **[built]** A theme change repaints in one frame. Reduced-motion is honoured everywhere.
- **Cross-check:** record a screen and step through it. Look for anything that appears with no transition, anything that swaps where it could have changed, and any timing that exists only once.

## 5. Words and hierarchy

- **[built]** The headline is the verdict, in a sentence: "Asha, Ben and 5 others are at work", "2–3 PM works for everyone". Numbers come with what they are ("3 hrs left", not "3h").
- **[said]** Each page has one key fact, and it stays reachable: on a phone the sticky top bar is logo and name on the left, the page's key fact in the middle, the theme switch on the right. For the Timeline that fact is "7 working"; for the Scheduler it is the suggested slot, then the picked time.
- **[said]** A thing called "centred" is centred on the screen, not in the space left over.
- **[said]** Show a person the way the rest of the app shows them: the fan shows names, because the sentence it grows from uses names.
- **[built]** One hero per card: the time, in large light numerals. Name is second, everything else is one quiet line.
- **[said]** Three type sizes across the whole app, and no heading in capitals. Nothing is heavier than medium (500), so hierarchy comes from size and colour. A test fails the build on a fourth size or a heavier weight.
- **Cross-check:** read only the largest text on each screen. Does it answer the question the user came with? Is there exactly one thing competing for first place?

## 6. One signature texture

- **[said]** Dither is the house style and was asked for by name (the dither-style collapse icon, the map, the rulers).
- **[built]** Every graphic in the app is the same ordered dither: the world map, the turning globe, the day ruler, the city code, the tick that opens a section. There is no second illustration style.
- **Cross-check:** list every non-text graphic in the app. If they would not look like they came from one hand, the app lacks this.

## 7. Phone is its own design

- **[said]** Layout decisions are made for the phone separately: what the header drops, what the top bar keeps, where the key fact lives.
- **[built]** Small controls keep their look and get an invisible 44px tap target on touch (24px with a pointer). Hover-only information has a tap equivalent.
- **[built]** The bottom of the page belongs to the tab bar; pinned bars respect the safe area.
- **Cross-check:** open the app at 390px wide. Is anything simply smaller, or cut, compared with desktop? That is a miss.

## 8. Interaction

- **[said]** A thing that looks like data but is useful to copy should copy itself on a press, and confirm on the spot. Handles do this on every platform, in the same way.
- **[said]** Feedback appears at the control that caused it, not in a toast elsewhere.
- **[built]** State lives in the URL where sharing makes sense (people and picked time in the Scheduler).
- **[built]** Tooltips are one styled component, never the browser's own.

## 9. How the work is done

- **[said]** Icons, logos and glyphs come from the product's icon pack or an open-licence set, with the licence noted. None are drawn by hand.
- **[said]** Alternatives are compared live, on a scratch page inside the real app with real tokens, then the losers and the scratch page are deleted.
- **[said]** A change that turns out wrong is reverted cleanly to what it was, not patched.
- **[built]** Dead code is not kept: an unused file or export fails the commit check.

## Values in this product

These are Teamline's numbers. Compare the pattern with other apps, not the digits.

| Area | What is used |
|---|---|
| Typeface | System font only. No monospace; numerals are tabular with the straight-stemmed 6 and 9 |
| Type sizes | Three only: 12 (small text), 16 (body), 32 (page headline and clock numerals) |
| Weights | Nothing above medium (500); regular for body, light for large clock numerals |
| Tracking | Slightly tight on large text (−0.01 to −0.025em); normal everywhere else |
| Shapes | Pills and circles for controls (most-used radius is "full"); 16px for cards; nested corners are concentric (outer = inner + gap) |
| Control heights | 44 and 40 for main controls, 32 for compact ones |
| Spacing | Steps of 4, 6, 8, 10, 12; 16 as the standard side padding |
| Neutrals | Cool greys with a trace of blue (hue 240, 2–14% saturation). Light theme: grey page, white cards. Dark theme: true black page, cards one step up |
| Signal colours | Vermilion (hue 14) for now and picked; green (hue 135) for working. Each has a darker text variant for legibility |
| Borders | 1px hairlines, close in lightness to the surface |
| Shadows | Only on floating things: soft, wide, 16–22% black |
| Motion | Appear 160ms, move 260ms, leave 120ms; one curve for travel, one for arrival |
| Icons | Filled glyphs for navigation; outline set at 16px, 1.5px stroke for everything else |

## Using this against other apps

For each other app, go through sections 1–9 and mark every principle as **same**, **different on purpose**, or **absent**.

- A principle that is **same** in three or more apps belongs in the personal taste file as a rule.
- One that is **different on purpose** is a product decision; keep it out of the taste file, or write it as "depends on …".
- **[built]** items that turn up **absent** elsewhere were probably this project's defaults, not taste. Drop them.
- The values table is worth comparing only for patterns: how many type sizes, how many signal colours, whether shapes are pills or rectangles, whether there is one motion scale.

## Limits of this document

- It reads one app. The **[said]** items come from the working sessions on this branch that are still on record; earlier decisions are visible only as code, so they are tagged **[built]** even if they were argued for at the time.
- Some **[built]** items may be the assistant's habits that were accepted without comment. They are the first to question.
