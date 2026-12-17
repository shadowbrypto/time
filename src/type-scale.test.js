import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"

// The app's type scale is three sizes and no more: 12px for small text, 16px
// for body text, 32px for headlines and clock numerals. Headings are never set
// in capitals. This fails when a fourth size or a capitals rule slips in.
const SIZES = ["12px", "16px", "32px"]

const sources = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return sources(path)
    return /\.(js|css)$/.test(name) && !/\.test\.js$/.test(name) ? [path] : []
  })

const files = sources(join(process.cwd(), "src")).map((path) => ({ path, text: readFileSync(path, "utf8") }))

test("text is set in three sizes only", () => {
  const strays = files.flatMap(({ path, text }) => [
    ...[...text.matchAll(/text-\[([\d.]+px)\]/g)].filter((match) => !SIZES.includes(match[1])).map((match) => `${path}: ${match[0]}`),
    ...[...text.matchAll(/(?:^|[\s"'`:])text-(xs|sm|base|lg|xl|\dxl)\b/g)].map((match) => `${path}: text-${match[1]}`),
    ...[...text.matchAll(/font-size:\s*([\d.]+px)/g)].filter((match) => !SIZES.includes(match[1])).map((match) => `${path}: ${match[0]}`),
    ...[...text.matchAll(/fontSize\s*:/g)].map((match) => `${path}: ${match[0]}`),
  ])
  expect(strays).toEqual([])
})

test("nothing is set in capitals by a style", () => {
  const strays = files.filter(({ text }) => /\buppercase\b|text-transform|small-caps/.test(text)).map(({ path }) => path)
  expect(strays).toEqual([])
})

// Nothing is heavier than medium (500): hierarchy comes from size and colour.
test("no weight above medium", () => {
  const strays = files.flatMap(({ path, text }) =>
    [...text.matchAll(/\bfont-(semibold|bold|extrabold|black)\b|font-weight:\s*([6-9]00|bold)/g)].map((match) => `${path}: ${match[0]}`)
  )
  expect(strays).toEqual([])
})
