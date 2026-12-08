import { test } from "vite-plus/test"
import { assertMatch } from "@std/assert"
import { commandTableSvg } from "./export-svg.ts"

test("escapes SVG table content", () => {
  const svg = commandTableSvg([{ distro: "A&B", command: "install <pkg>" }])
  assertMatch(svg, /A&amp;B/)
  assertMatch(svg, /install &lt;pkg&gt;/)
})
