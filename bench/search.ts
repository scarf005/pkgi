import { readFile } from "node:fs/promises"
import { test, describe } from "vite-plus/test"
import { NucleoMatcher } from "nucleo-matcher-wasm"

const catalog = JSON.parse(await readFile("cache/catalog.json", "utf8"))
const candidates = catalog.distros.find(
  (distro: { id: string }) => distro.id === "debian",
).fuzzy.li as string[]
const query = "libdbus-1.so.4"
const matcher = new NucleoMatcher(candidates)

const editDistance = (left: string, right: string) => {
  const previous = Array.from({ length: right.length + 1 }, (_, index) => index)
  for (let leftIndex = 1; leftIndex <= left.length; leftIndex += 1) {
    const current = [leftIndex]
    for (let rightIndex = 1; rightIndex <= right.length; rightIndex += 1) {
      current[rightIndex] = Math.min(
        current[rightIndex - 1] + 1,
        previous[rightIndex] + 1,
        previous[rightIndex - 1] +
          Number(left[leftIndex - 1] !== right[rightIndex - 1]),
      )
    }
    previous.splice(0, previous.length, ...current)
  }
  return previous[right.length]
}

describe("fuzzy search", () => {
  {
    const _benchName = `JavaScript edit-distance scan (${candidates.length.toLocaleString()} aliases)`
    test(_benchName, async ({ bench }) => {
      await bench(_benchName, () => {
        candidates.filter((candidate) => editDistance(query, candidate) <= 1)
      }).run()
    })
  }

  test("Nucleo WebAssembly candidate search", async ({ bench }) => {
    await bench("Nucleo WebAssembly candidate search", () => {
      matcher.matchLiteral(query, "fuzzy", { maxResults: 100 })
    }).run()
  })
})
