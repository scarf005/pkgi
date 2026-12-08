import { readFile } from "node:fs/promises"
import { parseCatalog } from "../src/catalog.ts"

const catalog = parseCatalog(
  JSON.parse(await readFile("cache/catalog.json", "utf8")),
)
const age = Date.now() - Date.parse(catalog.generatedAt)
if (age > 48 * 60 * 60 * 1000) throw new Error("catalog is older than 48 hours")

console.log(
  `validated ${catalog.sources.length} sources and ${
    catalog.distros.reduce((count, distro) =>
      count + Object.keys(distro.index).length, 0)
  } aliases`,
)
