// The 4×4 Bayer matrix as thresholds between 0 and 1. A cell is inked where
// its density beats the threshold at its place in the grid, which turns a
// smooth tone into an ordered pattern of dots.
export const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
].map((row) => row.map((value) => (value + 0.5) / 16))

export const threshold = (x, y) => BAYER[y & 3][x & 3]

export const smoothstep = (from, to, value) => {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

export const prefersStill = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
