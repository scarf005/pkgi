import { distros, packages, parseCatalog } from "../src/catalog.ts"

const source = await fetch(
  "https://docs.cataclysmbn.org/dev/guides/building/cmake/",
)
if (!source.ok) {
  throw new Error(`package source request failed: ${source.status}`)
}

const sourceText = await source.text()
const requiredSourceValues = ["glibc", "ninja-build", "libsdl3-dev"]
if (!requiredSourceValues.every((value) => sourceText.includes(value))) {
  throw new Error(
    "package source is missing its expected Linux dependency commands",
  )
}

const catalog = parseCatalog({
  generatedAt: new Date().toISOString(),
  distros,
  packages,
})

await Deno.mkdir("cache", { recursive: true })
await Deno.writeTextFile(
  "cache/catalog.json",
  `${JSON.stringify(catalog, null, 2)}\n`,
)
console.log(
  `cached ${catalog.packages.length} package records for ${catalog.distros.length} distros`,
)
