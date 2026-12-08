import { BAYER, smoothstep } from "./dither"

/*
  The turning globe (components/side-art.js): everything about it that does
  not depend on how the picture is made. It is drawn by globe-webgl.js, or by
  globe-canvas.js where WebGL is missing.

  A renderer is `create({ canvas, cells, radius, land, bayer })`, returning
  (or resolving to) `{ draw(frame), dispose() }`. `frame` says where the globe
  is this instant; see `frameAt`.
*/
export const RADIANS = Math.PI / 180
// Lit from the upper left.
const LIGHT = [-0.5, 0.48, 0.72].map((part) => part / Math.hypot(0.5, 0.48, 0.72))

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

// A place on the globe as a direction seen from the viewer: x right, y up, z toward us.
function toView(lon, lat, facing, tilt) {
  const turn = (lon - facing) * RADIANS
  const up = Math.sin(lat * RADIANS)
  const out = Math.cos(lat * RADIANS) * Math.cos(turn)
  return [
    Math.cos(lat * RADIANS) * Math.sin(turn),
    up * Math.cos(tilt) - out * Math.sin(tilt),
    up * Math.sin(tilt) + out * Math.cos(tilt),
  ]
}

// How fast it turns, in degrees a second: once round in a minute and a half.
const SPIN = 4
// How long one ring takes to widen from your place and fade, in seconds.
const PULSE = 2.6

// The globe at `seconds` since it started turning. `here` is the viewer's
// [longitude, latitude] or null; `colours` are { ink, mark } as [r, g, b].
export function frameAt(seconds, { here, cells, radius, colours }) {
  // It starts with your own meridian facing you.
  const facing = (here ? here[0] : (-new Date().getTimezoneOffset() / 60) * 15) + seconds * SPIN
  // Tipped so your place sits well up in the half that shows.
  const tilt = here ? Math.max(-40, Math.min(40, here[1] - 42)) * RADIANS : 8 * RADIANS

  // Your own place, as a cell on the grid and how strongly it shows; and the
  // ring of dots widening from it: [radius in cells, strength, squash].
  let mark = [-99, -99, 0]
  let pulse = [0, 0, 1]
  if (here) {
    const [x, y, z] = toView(here[0], here[1], facing, tilt)
    if (z > 0.04) {
      mark = [Math.round(cells / 2 + x * radius - 0.5), Math.round(cells / 2 - y * radius - 0.5), smoothstep(0.04, 0.3, z)]
      const phase = (seconds / PULSE) % 1
      // Flattened by depth, so near the rim the ring lies on the surface.
      pulse = [2.5 + phase * Math.max(6, radius * 0.11), (1 - phase) ** 1.5, Math.max(0.25, z)]
    }
  }
  return { cells, radius, facing, tilt, light: LIGHT, here: mark, pulse, ink: colours.ink, mark: colours.mark }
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
  // Beyond the rim there is nothing.
  if (flat_ > 1.0) {
    gl_FragColor = vec4(0.0);
    return;
  }
  float nz = sqrt(1.0 - flat_);
  float up = ny * uTilt.y + nz * uTilt.x;
  float outward = nz * uTilt.y - ny * uTilt.x;
  float lat = asin(clamp(up, -1.0, 1.0));
  float lon = uFacing + atan(nx, outward);
  float cover = texture2D(uLand, vec2(lon / (2.0 * PI) + 0.5, 0.5 - lat / PI)).a;
  // Lit from the upper left; the far side falls into shade.
  float light = max(0.0, dot(uLight, vec3(nx, ny, nz)));
  // Land carries the light; the sea is clear but for a breath of shade on the
  // dark side; the rim is a haze of dots, not a drawn line.
  float rim = smoothstep(0.8, 1.0, flat_);
  float density = max(
    max(cover * (0.3 + 0.55 * light), 0.16 * (1.0 - light) * (1.0 - cover) * smoothstep(0.2, 0.9, flat_)),
    0.4 * rim * rim
  );
  // The outermost cells fade, so the edge of the disc is soft.
  float alpha = (0.5 + 0.4 * light) * (1.0 - smoothstep(0.965, 1.0, flat_));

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
  uInk: frame.ink.map((part) => part / 255),
  uMark: frame.mark.map((part) => part / 255),
  uHere: frame.here,
  uPulse: frame.pulse,
})
