import { assertMatch } from "jsr:@std/assert@1"
import { commandTableSvg } from "./export-svg.ts"

Deno.test("escapes SVG table content", () => {
  const svg = commandTableSvg([{ distro: "A&B", command: "install <pkg>" }])
  assertMatch(svg, /A&amp;B/)
  assertMatch(svg, /install &lt;pkg&gt;/)
})
