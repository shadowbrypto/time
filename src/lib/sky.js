// The colour of the sky through a day, used as the ground of the dithered
// tiles (the head of a time-zone tile, the city code in the sidebar).

// [minute of the day, top of sky, bottom of sky].
const skies = [
  [0, "#0a0f2c", "#1a2152"],
  [270, "#0a0f2c", "#1a2152"],
  [330, "#27306f", "#c56a6a"],
  [390, "#4f7fcf", "#ffc37d"],
  [510, "#3f9bee", "#a9d8ff"],
  [960, "#3f9bee", "#a9d8ff"],
  [1065, "#5a78cc", "#ffb56e"],
  [1125, "#3a3a84", "#d2637a"],
  [1200, "#151a48", "#3a2f6b"],
  [1290, "#0a0f2c", "#1a2152"],
  [1440, "#0a0f2c", "#1a2152"],
]

const channels = (hex) => [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16))
const blend = (a, b, t) => {
  const [x, y] = [channels(a), channels(b)]
  return `rgb(${x.map((value, index) => Math.round(value + (y[index] - value) * t)).join(" ")})`
}

function skyAt(minutes) {
  const next = skies.findIndex(([at]) => at > minutes)
  const [from, to] = [skies[Math.max(0, next - 1)], skies[next === -1 ? skies.length - 1 : next]]
  const t = to[0] === from[0] ? 0 : (minutes - from[0]) / (to[0] - from[0])
  return { top: blend(from[1], to[1], t), bottom: blend(from[2], to[2], t) }
}

// A CSS background for that minute: the hour's colour, deepened toward navy
// and darker at the foot, so white text and white dots read on it at any hour.
// `pale` is its inverse: the same colour washed toward white, for dark ink.
export function skyGround(minutes, pale) {
  const sky = skyAt(((minutes % 1440) + 1440) % 1440)
  const base = `color-mix(in oklab, ${sky.top} 72%, ${sky.bottom})`
  return pale
    ? `linear-gradient(color-mix(in oklab, ${base} 22%, #fff), color-mix(in oklab, ${base} 46%, #fff))`
    : `linear-gradient(color-mix(in oklab, ${base} 80%, #081428), color-mix(in oklab, ${base} 38%, #081428))`
}
