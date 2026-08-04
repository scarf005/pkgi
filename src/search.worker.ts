import { NucleoMatcher } from "nucleo-matcher-wasm"
import {
  type CatalogDistro,
  type DistroId,
  parseCatalog,
  resolveCommands,
} from "./catalog.ts"

type SearchRequest = {
  id: number
  catalogUrl: string
  query: string
  visible: DistroId[]
}

type SearchResponse =
  | { id: number; commands: ReturnType<typeof resolveCommands> }
  | { id: number; error: string }

const fetchCatalog = async (url: string) => {
  const response = await fetch(url)
  if (!response.ok) throw new Error("Package cache is unavailable")
  return parseCatalog(await response.json())
}

const catalogs = new Map<string, ReturnType<typeof fetchCatalog>>()
const indexes = new Map<string, NucleoMatcher>()

const catalogFor = (url: string) => {
  let catalog = catalogs.get(url)
  if (!catalog) {
    catalog = fetchCatalog(url)
    catalogs.set(url, catalog)
  }
  return catalog
}

const fuzzyCandidates = ({ distro, input }: {
  distro: CatalogDistro
  input: string
}) => {
  const prefix = input.slice(0, 2)
  const aliases = distro.fuzzy[prefix] ?? []
  const key = `${distro.id}:${prefix}`
  let index = indexes.get(key)
  if (!index) {
    index = new NucleoMatcher(aliases)
    indexes.set(key, index)
  }
  return index.matchLiteral(input, "fuzzy", { maxResults: 100 }).map(
    ([item]: [string, number]) => item,
  )
}

globalThis.addEventListener(
  "message",
  async ({ data }: MessageEvent<SearchRequest>) => {
    try {
      const commands = resolveCommands({
        catalog: await catalogFor(data.catalogUrl),
        query: data.query,
        visible: new Set(data.visible),
        fuzzyCandidates,
      })
      globalThis.postMessage({ id: data.id, commands } satisfies SearchResponse)
    } catch (error) {
      globalThis.postMessage(
        {
          id: data.id,
          error: error instanceof Error
            ? error.message
            : "Package search failed",
        } satisfies SearchResponse,
      )
    }
  },
)
