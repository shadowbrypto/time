import { smoothstep, threshold } from "./dither"
import { RADIANS } from "./globe"

// The globe without a graphics card: every cell worked out in JavaScript and
// written to a 2D canvas. Used where WebGL is not available.
export function create({ canvas, cells, radius, land }) {
  const context = canvas.getContext("2d")
  const map = land.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, land.width, land.height).data
  const [W, H] = [land.width, land.height]
  const coverAt = (lon, lat) => {
    const u = (lon / (2 * Math.PI) + 0.5) * W - 0.5
    const v = Math.max(0, Math.min(H - 1.001, (0.5 - lat / Math.PI) * H - 0.5))
    const x0 = Math.floor(u)
    const y0 = Math.floor(v)
    const fx = u - x0
    const fy = v - y0
    const left = ((x0 % W) + W) % W
    const right = (left + 1) % W
    const a = (x, y) => map[(y * W + x) * 4 + 3] / 255
    return (a(left, y0) * (1 - fx) + a(right, y0) * fx) * (1 - fy) + (a(left, y0 + 1) * (1 - fx) + a(right, y0 + 1) * fx) * fy
  }

  return {
    draw(frame) {
      const image = context.createImageData(cells, cells)
      const centre = cells / 2
      const [sinTilt, cosTilt] = [Math.sin(frame.tilt), Math.cos(frame.tilt)]
      const sun = frame.light
      const facing = frame.facing * RADIANS
      for (let y = 0; y < cells; y += 1) {
        for (let x = 0; x < cells; x += 1) {
          const nx = (x + 0.5 - centre) / radius
          const ny = (centre - y - 0.5) / radius
          const flat = nx * nx + ny * ny
          let density
          let alpha
          if (flat > 1) {
            if (!frame.halo || flat > 1.26) continue
            const r = Math.sqrt(flat)
            const lit = 0.25 + 0.75 * Math.max(0, (nx * sun[0] + ny * sun[1]) / r)
            density = 0.34 * lit * (1 - smoothstep(1, 1.12, r))
            alpha = 0.55
          } else {
            const nz = Math.sqrt(1 - flat)
            const up = ny * cosTilt + nz * sinTilt
            const out = nz * cosTilt - ny * sinTilt
            const cover = coverAt(facing + Math.atan2(nx, out), Math.asin(Math.max(-1, Math.min(1, up))))
            const toward = sun[0] * nx + sun[1] * ny + sun[2] * nz
            const light = frame.real ? smoothstep(-0.12, 0.5, toward) : Math.max(0, toward)
            const rim = smoothstep(0.8, 1, flat)
            density = Math.max(
              cover * (0.3 + 0.55 * light),
              (frame.real ? 0.05 : 0.16) * (1 - light) * (1 - cover) * smoothstep(0.2, 0.9, flat),
              0.4 * rim * rim
            )
            alpha = (0.5 + 0.4 * light) * (frame.halo ? 1 : 1 - smoothstep(0.965, 1, flat))
          }
          if (density <= threshold(x, y)) continue
          const at = (y * cells + x) * 4
          image.data[at] = frame.ink[0]
          image.data[at + 1] = frame.ink[1]
          image.data[at + 2] = frame.ink[2]
          image.data[at + 3] = Math.round(Math.min(1, alpha) * 255)
        }
      }
      const [cx, cy, strength] = frame.here
      if (strength > 0) {
        const [reach, fade, squash] = frame.pulse
        if (fade > 0) {
          const span = Math.ceil(reach) + 1
          for (let dy = -span; dy <= span; dy += 1) {
            for (let dx = -span; dx <= span; dx += 1) {
              const x = cx + dx
              const y = cy + dy
              if (x < 0 || y < 0 || x >= cells || y >= cells) continue
              if (Math.abs(Math.hypot(dx, dy / squash) - reach) >= 0.6 || fade * strength <= threshold(x, y)) continue
              const at = (y * cells + x) * 4
              image.data[at] = frame.mark[0]
              image.data[at + 1] = frame.mark[1]
              image.data[at + 2] = frame.mark[2]
              image.data[at + 3] = 255
            }
          }
        }
        for (let dy = -2; dy <= 2; dy += 1) {
          for (let dx = -2; dx <= 2; dx += 1) {
            const x = cx + dx
            const y = cy + dy
            if (x < 0 || y < 0 || x >= cells || y >= cells) continue
            const at = (y * cells + x) * 4
            if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
              image.data[at + 3] *= 1 - strength
              continue
            }
            image.data[at] = frame.mark[0]
            image.data[at + 1] = frame.mark[1]
            image.data[at + 2] = frame.mark[2]
            image.data[at + 3] = Math.round(255 * strength)
          }
        }
      }
      context.putImageData(image, 0, 0)
    },
    dispose() {},
  }
}
