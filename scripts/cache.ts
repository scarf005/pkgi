import { spawn } from "node:child_process"
import { once } from "node:events"
import { mkdir, rename, writeFile } from "node:fs/promises"
import { Readable } from "node:stream"
import type { ReadableStream as NodeReadableStream } from "node:stream/web"
import { pipeline } from "node:stream/promises"
import { text } from "node:stream/consumers"
import {
  type CatalogDistro,
  type DistroId,
  distros,
  parseCatalog,
} from "../src/catalog.ts"
import { providerAlias } from "./cache-utils.ts"

type SourceResult = {
  id: DistroId
  url: string
  index: Map<string, string>
}

const decoder = new TextDecoder()
const normalize = (value: string) => value.trim().toLowerCase()

const fetchResponse = async (url: string) => {
  const response = await fetch(url, {
    headers: { "user-agent": "pkgi package cache" },
  })
  if (!response.ok) throw new Error(`${url} returned ${response.status}`)
  return response
}

const decompressedStream = async ({
  url,
  program,
  args,
}: {
  url: string
  program: string
  args: string[]
}) => {
  const response = await fetchResponse(url)
  const child = spawn(program, args, {
    env: { ...process.env, LD_LIBRARY_PATH: "" },
  })
  if (!response.body) throw new Error(`${url} has no body`)
  const stderr = text(child.stderr)
  const complete = Promise.all([
    pipeline(
      Readable.fromWeb(response.body as unknown as NodeReadableStream),
      child.stdin,
    ),
    once(child, "close"),
  ]).then(async ([, [code]]) => {
    if (code !== 0) {
      throw new Error(`${program} could not decompress ${url}: ${await stderr}`)
    }
  })
  complete.catch(() => {})
  return {
    body: Readable.toWeb(child.stdout) as unknown as ReadableStream<
      Uint8Array<ArrayBuffer>
    >,
    complete,
  }
}

const decompressedText = async ({
  url,
  program,
  args,
}: {
  url: string
  program: string
  args: string[]
}) => {
  const stream = await decompressedStream({ url, program, args })
  const text = await new Response(stream.body).text()
  await stream.complete
  return text
}

const gzipText = async (url: string) =>
  decompressedText({ url, program: "gzip", args: ["--decompress", "--stdout"] })

const zstdText = async (url: string) =>
  decompressedText({
    url,
    program: "zstd",
    args: ["--decompress", "--quiet", "--stdout"],
  })

const add = ({
  index,
  alias,
  packageName,
}: {
  index: Map<string, string>
  alias: string
  packageName: string
}) => {
  const key = normalize(alias)
  const value = packageName.trim()
  if (key && value && !index.has(key)) index.set(key, value)
}

const providerScore = ({
  alias,
  packageName,
}: {
  alias: string
  packageName: string
}) => {
  const stem = normalize(alias)
    .replace(/^lib/, "")
    .replace(/\.so.*$/, "")
    .replace(/[-_.]?\d.*$/, "")
  const value = normalize(packageName)
  return (
    Number(value.includes(stem)) * 10 +
    Number(value.startsWith(stem)) * 4 +
    Number(value.startsWith(`lib${stem}`)) * 5 +
    Number(value.startsWith("lib")) * 5 +
    Number(value.includes("libs")) * 3 -
    Number(value.includes("lib32")) * 3 -
    Number(/(?:test|debug|doc|devel)/.test(value)) * 4
  )
}

const addProvider = ({
  index,
  alias,
  packageName,
}: {
  index: Map<string, string>
  alias: string
  packageName: string
}) => {
  const existing = index.get(normalize(alias))
  if (
    !existing ||
    providerScore({ alias, packageName }) >
      providerScore({ alias, packageName: existing })
  ) {
    index.set(normalize(alias), packageName)
  }
}

const addPackage = ({
  index,
  packageName,
  provides = [],
}: {
  index: Map<string, string>
  packageName: string
  provides?: string[]
}) => {
  add({ index, alias: packageName, packageName })
  for (const provide of provides) {
    addProvider({
      index,
      alias: providerAlias(provide),
      packageName,
    })
  }
}

const debFields = (paragraph: string) => {
  const fields = new Map<string, string>()
  for (const line of paragraph.replace(/\n /g, " ").split("\n")) {
    const separator = line.indexOf(":")
    if (separator > 0) {
      fields.set(line.slice(0, separator), line.slice(separator + 1).trim())
    }
  }
  return fields
}

const debIndex = async ({
  id,
  packagesUrl,
  contentsUrl,
}: {
  id: DistroId
  packagesUrl: string
  contentsUrl: string
}): Promise<SourceResult> => {
  const index = new Map<string, string>()
  const packages = await gzipText(packagesUrl)
  for (const paragraph of packages.split("\n\n")) {
    const fields = debFields(paragraph)
    const packageName = fields.get("Package")
    if (!packageName) continue
    const provides = (fields.get("Provides") ?? "")
      .split(",")
      .map((value) => value.trim().replace(/\s*\(.*$/, ""))
    addPackage({ index, packageName, provides })
  }

  const contents = await decompressedStream({
    url: contentsUrl,
    program: "gzip",
    args: ["--decompress", "--stdout"],
  })
  const reader = contents.body.pipeThrough(new TextDecoderStream()).getReader()
  let remainder = ""
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    const lines = `${remainder}${value}`.split("\n")
    remainder = lines.pop() ?? ""
    for (const line of lines) {
      const match = /^(\S+)\s+(.+)$/.exec(line)
      if (!match) continue
      const basename = match[1].split("/").at(-1) ?? ""
      if (!/\.so(?:\.\d+)*$/.test(basename)) continue
      const provider = match[2].split(",")[0].trim().split("/").at(-1)
      if (provider) {
        addProvider({ index, alias: basename, packageName: provider })
      }
    }
  }

  await contents.complete
  return { id, url: contentsUrl, index }
}

const primaryLocation = (repomd: string) => {
  const match = /<data type="primary">[\s\S]*?<location href="([^"]+)"/.exec(
    repomd,
  )
  if (!match) throw new Error("rpm repository has no primary metadata")
  return match[1]
}

const rpmIndex = async ({
  id,
  root,
}: {
  id: DistroId
  root: string
}): Promise<SourceResult> => {
  const repomd = await (
    await fetchResponse(`${root}/repodata/repomd.xml`)
  ).text()
  const location = primaryLocation(repomd)
  const xml = await zstdText(`${root}/${location}`)
  const index = new Map<string, string>()

  for (const block of xml.matchAll(
    /<package type="rpm">([\s\S]*?)<\/package>/g,
  )) {
    const packageName = /<name>([^<]+)<\/name>/.exec(block[1])?.[1]
    if (!packageName) continue
    const provides = [...block[1].matchAll(/<rpm:entry name="([^"]+)"/g)].map(
      (match) => match[1],
    )
    addPackage({ index, packageName, provides })
  }

  return { id, url: `${root}/${location}`, index }
}

const tarEntries = (bytes: Uint8Array) => {
  const entries: { name: string; content: Uint8Array }[] = []
  let offset = 0
  while (offset + 512 <= bytes.length) {
    const header = bytes.slice(offset, offset + 512)
    const name = decoder.decode(header.slice(0, 100)).replace(/\0.*$/, "")
    if (!name) break
    const size =
      Number.parseInt(
        decoder.decode(header.slice(124, 136)).replace(/\0.*$/, "").trim(),
        8,
      ) || 0
    const start = offset + 512
    entries.push({ name, content: bytes.slice(start, start + size) })
    offset = start + Math.ceil(size / 512) * 512
  }
  return entries
}

const gzipBytes = async (url: string) => {
  const stream = await decompressedStream({
    url,
    program: "gzip",
    args: ["--decompress", "--stdout"],
  })
  const bytes = new Uint8Array(await new Response(stream.body).arrayBuffer())
  await stream.complete
  return bytes
}

const archIndex = async (): Promise<SourceResult> => {
  const index = new Map<string, string>()
  const urls = ["core", "extra", "multilib"].map(
    (repo) => `https://geo.mirror.pkgbuild.com/${repo}/os/x86_64/${repo}.files`,
  )
  for (const url of urls) {
    const entries = tarEntries(await gzipBytes(url))
    const packageNames = new Map(
      entries
        .filter(({ name }) => name.endsWith("/desc"))
        .flatMap(({ name, content }) => {
          const packageName = /%NAME%\n([^\n]+)/.exec(
            decoder.decode(content),
          )?.[1]
          return packageName ? [[name.slice(0, -5), packageName] as const] : []
        }),
    )
    for (const { name, content } of entries) {
      if (!name.endsWith("/files")) continue
      const packageName = packageNames.get(name.slice(0, -6))
      if (!packageName) continue
      addPackage({ index, packageName })
      for (const path of decoder.decode(content).split("\n")) {
        const basename = path.split("/").at(-1) ?? ""
        if (/\.so(?:\.\d+)*$/.test(basename)) {
          addProvider({ index, alias: basename, packageName })
        }
      }
    }
  }
  return { id: "arch", url: urls[0], index }
}

const alpineIndex = async (): Promise<SourceResult> => {
  const url =
    "https://dl-cdn.alpinelinux.org/alpine/edge/main/x86_64/APKINDEX.tar.gz"
  const archive = tarEntries(await gzipBytes(url))
  const index = new Map<string, string>()
  const apkIndex = archive.find(({ name }) => name === "APKINDEX")
  if (!apkIndex) throw new Error("Alpine archive has no APKINDEX")
  for (const entry of decoder.decode(apkIndex.content).split("\n\n")) {
    const packageName = /^P:(.+)$/m.exec(entry)?.[1]
    if (!packageName) continue
    const provides = (entry.match(/^p:(.+)$/m)?.[1] ?? "").split(" ")
    addPackage({ index, packageName, provides })
  }
  return { id: "alpine", url, index }
}

const gentooIndex = async (): Promise<SourceResult> => {
  const url =
    "https://distfiles.gentoo.org/releases/amd64/binpackages/23.0/x86-64/Packages.gz"
  const index = new Map<string, string>()
  for (const entry of (await gzipText(url)).split("\n\n")) {
    const cpv = /^CPV:(.+)$/m.exec(entry)?.[1]?.trim()
    if (!cpv) continue
    const atom = cpv.replace(/\/([^/]+)-\d[^/]*$/, "/$1")
    addPackage({ index, packageName: atom })
    add({ index, alias: atom.split("/").at(-1) ?? atom, packageName: atom })
  }
  return { id: "gentoo", url, index }
}

const fetchers = [
  [
    "ubuntu",
    () =>
      debIndex({
        id: "ubuntu",
        packagesUrl:
          "https://archive.ubuntu.com/ubuntu/dists/noble/main/binary-amd64/Packages.gz",
        contentsUrl:
          "https://archive.ubuntu.com/ubuntu/dists/noble/Contents-amd64.gz",
      }),
  ],
  [
    "debian",
    () =>
      debIndex({
        id: "debian",
        packagesUrl:
          "https://deb.debian.org/debian/dists/stable/main/binary-amd64/Packages.gz",
        contentsUrl:
          "https://deb.debian.org/debian/dists/stable/main/Contents-amd64.gz",
      }),
  ],
  [
    "fedora",
    () =>
      rpmIndex({
        id: "fedora",
        root: "https://download.fedoraproject.org/pub/fedora/linux/releases/42/Everything/x86_64/os",
      }),
  ],
  [
    "opensuse",
    () =>
      rpmIndex({
        id: "opensuse",
        root: "https://download.opensuse.org/tumbleweed/repo/oss",
      }),
  ],
  ["arch", archIndex],
  ["alpine", alpineIndex],
  ["gentoo", gentooIndex],
] as const
const sourceResults: SourceResult[] = []
for (const [name, fetcher] of fetchers) {
  console.log(`caching ${name}`)
  sourceResults.push(await fetcher())
}

const gentoo = sourceResults.find(({ id }) => id === "gentoo")
const gentooDbus = gentoo?.index.get("dbus")
if (!gentoo || gentooDbus !== "sys-apps/dbus") {
  throw new Error("Gentoo binhost does not provide the required dbus package")
}
addProvider({
  index: gentoo.index,
  alias: "libdbus-1.so.3",
  packageName: gentooDbus,
})

const byId = new Map(sourceResults.map((result) => [result.id, result]))
const generatedAt = new Date().toISOString()
const catalog = parseCatalog({
  schemaVersion: 1,
  generatedAt,
  sources: distros.map(({ id }) => {
    const source = byId.get(id)
    if (!source) throw new Error(`missing ${id} source`)
    return {
      id,
      url: source.url,
      fetchedAt: generatedAt,
      entries: source.index.size,
    }
  }),
  distros: distros.map((distro): CatalogDistro => {
    const source = byId.get(distro.id)
    if (!source) throw new Error(`missing ${distro.id} source`)
    const aliases = [...source.index.keys()].sort((left, right) =>
      left.localeCompare(right),
    )
    const fuzzy = aliases.reduce<Record<string, string[]>>((index, alias) => {
      const prefix = alias.slice(0, 2)
      ;(index[prefix] ??= []).push(alias)
      return index
    }, {})
    return {
      ...distro,
      index: Object.fromEntries(
        aliases.map((alias) => [alias, source.index.get(alias)!]),
      ),
      fuzzy,
    }
  }),
})

await mkdir("cache", { recursive: true })
await writeFile("cache/catalog.json.tmp", `${JSON.stringify(catalog)}\n`)
await rename("cache/catalog.json.tmp", "cache/catalog.json")
console.log(
  `cached ${catalog.distros.reduce(
    (count, distro) => count + Object.keys(distro.index).length,
    0,
  )} aliases for ${catalog.distros.length} distros`,
)
