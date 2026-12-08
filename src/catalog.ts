import * as v from "@valibot/valibot"

export const distroIds = [
  "ubuntu",
  "debian",
  "fedora",
  "arch",
  "alpine",
  "opensuse",
  "gentoo",
] as const

export type DistroId = (typeof distroIds)[number]

export type Distro = {
  id: DistroId
  name: string
  install: string
}

export type CatalogDistro = Distro & {
  index: Record<string, string>
  fuzzy: Record<string, string[]>
}

export type CatalogSource = {
  id: DistroId
  url: string
  fetchedAt: string
  entries: number
}

export type PackageCatalog = {
  schemaVersion: 1
  generatedAt: string
  sources: CatalogSource[]
  distros: CatalogDistro[]
}

export type SearchMatch = {
  input: string
  matched: string
  packageName: string
  fuzzy: boolean
}

export type DistributionCommand = {
  distro: Distro
  command?: string
  matches: SearchMatch[]
  unavailable: string[]
}

export type FuzzyCandidates = ({
  distro,
  input,
}: {
  distro: CatalogDistro
  input: string
}) => string[]

const distroSchema = v.object({
  id: v.picklist(distroIds),
  name: v.pipe(v.string(), v.minLength(1)),
  install: v.pipe(v.string(), v.minLength(1)),
  index: v.record(v.string(), v.pipe(v.string(), v.minLength(1))),
  fuzzy: v.record(v.string(), v.array(v.string())),
})

export const catalogSchema = v.object({
  schemaVersion: v.literal(1),
  generatedAt: v.pipe(v.string(), v.isoTimestamp()),
  sources: v.pipe(
    v.array(
      v.object({
        id: v.picklist(distroIds),
        url: v.pipe(v.string(), v.url()),
        fetchedAt: v.pipe(v.string(), v.isoTimestamp()),
        entries: v.pipe(v.number(), v.integer(), v.minValue(1)),
      }),
    ),
    v.length(distroIds.length),
  ),
  distros: v.pipe(v.array(distroSchema), v.length(distroIds.length)),
})

export const distros: Distro[] = [
  { id: "ubuntu", name: "Ubuntu", install: "sudo apt install" },
  { id: "debian", name: "Debian", install: "sudo apt install" },
  { id: "fedora", name: "Fedora", install: "sudo dnf install" },
  { id: "arch", name: "Arch", install: "sudo pacman -S" },
  { id: "alpine", name: "Alpine", install: "sudo apk add" },
  { id: "opensuse", name: "openSUSE", install: "sudo zypper install" },
  { id: "gentoo", name: "Gentoo", install: "sudo emerge" },
]

const normalize = (value: string) => value.trim().toLowerCase()
const tokenPattern = /[a-zA-Z][a-zA-Z0-9+_.:/-]*/g
const isVersion = (value: string) => /^v?\d+(\.\d+)*$/.test(value)

export const parsePackageInput = (value: string): string[] => {
  const seen = new Set<string>()

  for (const token of value.match(tokenPattern) ?? []) {
    const normalized = normalize(token)
    if (!isVersion(normalized)) seen.add(normalized)
  }

  return [...seen]
}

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

const isAdjacentTransposition = (left: string, right: string) => {
  if (left.length !== right.length) return false
  const differences = [...left].flatMap((character, index) =>
    character === right[index] ? [] : [index],
  )
  return (
    differences.length === 2 &&
    differences[1] === differences[0] + 1 &&
    left[differences[0]] === right[differences[1]] &&
    left[differences[1]] === right[differences[0]]
  )
}

const fuzzyMatch = ({
  distro,
  input,
  fuzzyCandidates,
}: {
  distro: CatalogDistro
  input: string
  fuzzyCandidates?: FuzzyCandidates
}) => {
  if (input.length < 5) return undefined
  const aliases = distro.fuzzy[input.slice(0, 2)] ?? []
  const sharedLibraryPrefixMatch = () => {
    const ranked = aliases
      .filter(
        (candidate) =>
          candidate.startsWith(input) && /\.so\.\d+(?:\.\d+)*$/.test(candidate),
      )
      .map((candidate) => {
        const suffix = candidate.slice(input.length)
        const canonicalSoname = /^[-_.]?\d+\.so\./.test(suffix)
        const stableSoname = /\.so\.\d+$/.test(candidate)
        const versionedSoname = /\.so\.\d+(?:\.\d+)+$/.test(candidate)
        const numericSuffix = /^[-_.]?\d/.test(suffix)
        return {
          candidate,
          score:
            Number(canonicalSoname) * 4 +
            Number(stableSoname) * 4 +
            Number(numericSuffix) * 2 -
            Number(versionedSoname),
        }
      })
      .sort(
        (left, right) =>
          right.score - left.score ||
          left.candidate.localeCompare(right.candidate),
      )
    const best = ranked[0]
    const second = ranked[1]
    return !best || best.score === second?.score ? undefined : best.candidate
  }
  const findMatch = (candidates: string[]) => {
    const ranked = candidates
      .map((candidate) => ({
        candidate,
        distance: isAdjacentTransposition(input, candidate)
          ? 1
          : editDistance(input, candidate),
      }))
      .filter(({ distance }) => distance <= 1)
      .sort(
        (left, right) =>
          left.distance - right.distance ||
          left.candidate.localeCompare(right.candidate),
      )
    const best = ranked[0]
    const second = ranked[1]
    return !best || best.distance === second?.distance
      ? undefined
      : best.candidate
  }

  return (
    sharedLibraryPrefixMatch() ??
    findMatch(fuzzyCandidates?.({ distro, input }) ?? aliases) ??
    (fuzzyCandidates ? findMatch(aliases) : undefined)
  )
}

export const resolveCommands = ({
  catalog,
  query,
  visible,
  fuzzyCandidates,
}: {
  catalog: PackageCatalog
  query: string
  visible: Set<DistroId>
  fuzzyCandidates?: FuzzyCandidates
}): DistributionCommand[] => {
  const inputs = parsePackageInput(query)
  if (!inputs.length) return []

  return catalog.distros
    .filter((distro) => visible.has(distro.id))
    .map((distro) => {
      const matches: SearchMatch[] = []
      const unavailable: string[] = []

      for (const input of inputs) {
        const exact = distro.index[input]
        const matched = exact
          ? input
          : fuzzyMatch({ distro, input, fuzzyCandidates })
        const packageName = matched ? distro.index[matched] : undefined
        if (!matched || !packageName) {
          unavailable.push(input)
          continue
        }
        matches.push({ input, matched, packageName, fuzzy: !exact })
      }

      return {
        distro,
        matches,
        unavailable,
        command: unavailable.length
          ? undefined
          : `${distro.install} ${[
              ...new Set(matches.map(({ packageName }) => packageName)),
            ].join(" ")}`,
      }
    })
}

export const parseCatalog = (input: unknown): PackageCatalog => {
  const catalog = v.parse(catalogSchema, input) as PackageCatalog
  const ids = new Set(catalog.distros.map(({ id }) => id))
  const sourceIds = new Set(catalog.sources.map(({ id }) => id))

  if (!distroIds.every((id) => ids.has(id) && sourceIds.has(id))) {
    throw new Error("catalog must contain every supported distro")
  }

  return catalog
}
