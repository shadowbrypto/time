import { BAYER, smoothstep } from "./dither"

/*
  The turning globe (components/globe-view.js): everything about it that does
  not depend on how the picture is made. The sidebar draws it with
  globe-webgl.js, or globe-canvas.js where WebGL is missing; the lab page
  (/lab) tries other renderers against the same frames.

  A renderer is `create({ canvas, cells, radius, land, bayer })`, returning
  (or resolving to) `{ draw(frame), dispose() }`. `frame` says where the globe
  is this instant; see `frameAt`.
*/
export const RADIANS = Math.PI / 180
const STUDIO = [-0.5, 0.48, 0.72].map((part) => part / Math.hypot(0.5, 0.48, 0.72))

// How much of each place is land, as the alpha of a 2:1 picture of the world
// (180°W at the left edge, 90°N at the top), with softened coasts.
export function landCanvas(countries, width = 1024, height = 512) {
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext("2d", { willReadFrequently: true })
  if ("filter" in context) context.filter = `blur(${(width / 720) * 1.4}px)`
  // The country paths are in units of 3 degrees, from 180°W and 78°N.
  context.setTransform(width / 120, 0, 0, height / 60, 0, (12 / 180) * height)
  context.fillStyle = "#f00"
  countries.forEach((country) => context.fill(new Path2D(country.d)))
  return canvas
}

// The 4×4 Bayer thresholds as a picture, for a shader to look up.
export function bayerCanvas() {
  const canvas = document.createElement("canvas")
  canvas.width = 4
  canvas.height = 4
  const context = canvas.getContext("2d")
  const image = context.createImageData(4, 4)
  BAYER.forEach((row, y) =>
    row.forEach((value, x) => {
      const at = (y * 4 + x) * 4
      image.data[at] = image.data[at + 1] = image.data[at + 2] = Math.round(value * 255)
      image.data[at + 3] = 255
    })
  )
  context.putImageData(image, 0, 0)
  return canvas
}

// Where the sun is overhead right now, as [longitude, latitude] in degrees.
export function sunPlace(date = new Date()) {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0)
  const day = (date.getTime() - start) / 86400000
  const hours = date.getUTCHours() + date.getUTCMinutes() / 60
  return [-(hours - 12) * 15, -23.44 * Math.cos((2 * Math.PI * (day + 10)) / 365)]
}

// A place on the globe as a direction seen from the viewer: x right, y up, z toward us.
export function toView(lon, lat, facing, tilt) {
  const turn = (lon - facing) * RADIANS
  const up = Math.sin(lat * RADIANS)
  const out = Math.cos(lat * RADIANS) * Math.cos(turn)
  return [
    Math.cos(lat * RADIANS) * Math.sin(turn),
    up * Math.cos(tilt) - out * Math.sin(tilt),
    up * Math.sin(tilt) + out * Math.cos(tilt),
  ]
}

/*
  The globe at `seconds` since it started.
  `options`: motion ("spin" | "sway" | "still"), light ("studio" | "sun"),
  halo, pulse, clouds (booleans). `turn` is how far it has been dragged, in degrees.
*/
export function frameAt(seconds, { here, cells, radius, options, colours, turn = 0 }) {
  const base = here ? here[0] : (-new Date().getTimezoneOffset() / 60) * 15
  const facing =
    turn + (options.motion === "spin" ? base + seconds * 4 : options.motion === "sway" ? base + 30 * Math.sin(seconds * 0.16) : base)
  // Tipped so your place sits well up in the half that shows.
  const tilt = here ? Math.max(-40, Math.min(40, here[1] - 42)) * RADIANS : 8 * RADIANS
  const real = options.light === "sun"
  const light = real ? toView(...sunPlace(), facing, tilt) : STUDIO

  // Your own place, as a cell on the grid and how strongly it shows.
  let mark = [-99, -99, 0]
  // A ring of dots that widens from your place and fades: [radius in cells, strength, squash].
  let pulse = [0, 0, 1]
  if (here) {
    const [x, y, z] = toView(here[0], here[1], facing, tilt)
    if (z > 0.04) {
      mark = [Math.round(cells / 2 + x * radius - 0.5), Math.round(cells / 2 - y * radius - 0.5), smoothstep(0.04, 0.3, z)]
      if (options.pulse) {
        const phase = (seconds / 2.6) % 1
        // Flattened by depth, so near the rim the ring lies on the surface.
        pulse = [2.5 + phase * Math.max(6, radius * 0.11), (1 - phase) ** 1.5, Math.max(0.25, z)]
      }
    }
  }
  return {
    seconds,
    cells,
    radius,
    facing,
    tilt,
    light,
    real,
    halo: Boolean(options.halo),
    dome: Boolean(options.dome),
    clouds: Boolean(options.clouds),
    here: mark,
    pulse,
    ink: colours.ink,
    mark: colours.mark,
  }
}

export const VERTEX = `
attribute vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }
`

// The whole globe in one fragment shader: each cell of the low canvas finds
// the place under it on a sphere, looks up the land there, lights it, and is
// inked or left clear by the Bayer threshold at its place in the grid.
export const FRAGMENT = `
precision highp float;
uniform vec2 uCells;
uniform float uRadius;
uniform float uFacing;
uniform vec2 uTilt;
uniform vec3 uLight;
uniform float uReal;
uniform float uHalo;
uniform float uDome;
uniform vec3 uInk;
uniform vec3 uMark;
uniform vec3 uHere;
uniform vec3 uPulse;
uniform sampler2D uLand;
uniform sampler2D uBayer;
const float PI = 3.141592653589793;

void main() {
  vec2 cell = vec2(floor(gl_FragCoord.x), floor(uCells.y - gl_FragCoord.y));
  float centre = uCells.x * 0.5;

  // Your place: one square of three cells, with a clear cell around it.
  vec2 away = abs(cell - uHere.xy);
  float ring = max(away.x, away.y);
  if (uHere.z > 0.0 && ring <= 1.0) {
    gl_FragColor = vec4(uMark * uHere.z, uHere.z);
    return;
  }
  float clear = ring <= 2.0 ? 1.0 - uHere.z : 1.0;
  float limit = texture2D(uBayer, (cell + 0.5) / 4.0).r;
  vec2 from = cell - uHere.xy;
  float reach = length(vec2(from.x, from.y / uPulse.z));
  if (uHere.z > 0.0 && abs(reach - uPulse.x) < 0.6 && uPulse.y * uHere.z > limit) {
    gl_FragColor = vec4(uMark, 1.0);
    return;
  }

  float nx = (cell.x + 0.5 - centre) / uRadius;
  float ny = (centre - cell.y - 0.5) / uRadius;
  float flat_ = nx * nx + ny * ny;
  float density;
  float alpha;

  if (flat_ > 1.0) {
    // A haze of air beyond the rim, brighter toward the light.
    float r = sqrt(flat_);
    float lit = 0.25 + 0.75 * max(0.0, dot(vec2(nx, ny) / r, uLight.xy));
    density = uHalo * 0.34 * lit * (1.0 - smoothstep(1.0, 1.12, r));
    // Dome: the air keeps close to the rim and is gone by the foot, so the corners stay clean.
    density = mix(density, uHalo * 0.24 * lit * (1.0 - smoothstep(1.0, 1.07, r)) * smoothstep(0.05, 0.45, ny), uDome);
    alpha = 0.55;
  } else {
    float nz = sqrt(1.0 - flat_);
    float up = ny * uTilt.y + nz * uTilt.x;
    float outward = nz * uTilt.y - ny * uTilt.x;
    float lat = asin(clamp(up, -1.0, 1.0));
    float lon = uFacing + atan(nx, outward);
    float cover = texture2D(uLand, vec2(lon / (2.0 * PI) + 0.5, 0.5 - lat / PI)).a;
    float facing = dot(uLight, vec3(nx, ny, nz));
    float light = mix(max(0.0, facing), smoothstep(-0.12, 0.5, facing), uReal);
    float rim = smoothstep(0.8, 1.0, flat_);
    density = max(
      max(cover * (0.3 + 0.55 * light), (0.16 - 0.11 * uReal) * (1.0 - light) * (1.0 - cover) * smoothstep(0.2, 0.9, flat_)),
      0.4 * rim * rim
    );
    alpha = (0.5 + 0.4 * light) * mix(1.0 - smoothstep(0.965, 1.0, flat_), 1.0, max(uHalo, uDome));
    if (uDome > 0.5) {
      // A proper half circle: the land and sea thin out toward the flat foot,
      // while one unbroken line of cells draws the rim all the way down to it.
      density *= smoothstep(0.0, 0.42, ny);
      if ((1.0 - sqrt(flat_)) * uRadius < 1.0) {
        density = 2.0;
        alpha = 0.62;
      }
    }
  }

  if (density <= limit) {
    gl_FragColor = vec4(0.0);
    return;
  }
  alpha = min(1.0, alpha) * clear;
  gl_FragColor = vec4(uInk * alpha, alpha);
}
`

// The uniforms of FRAGMENT for one frame, as plain values.
export const uniformsFor = (frame) => ({
  uCells: [frame.cells, frame.cells],
  uRadius: frame.radius,
  uFacing: frame.facing * RADIANS,
  uTilt: [Math.sin(frame.tilt), Math.cos(frame.tilt)],
  uLight: frame.light,
  uReal: frame.real ? 1 : 0,
  uHalo: frame.halo ? 1 : 0,
  uDome: frame.dome ? 1 : 0,
  uInk: frame.ink.map((part) => part / 255),
  uMark: frame.mark.map((part) => part / 255),
  uHere: frame.here,
  uPulse: frame.pulse,
})
