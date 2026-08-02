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

export type PackageRecord = {
  aliases: string[]
  packages: Record<DistroId, string>
}

export type PackageCatalog = {
  generatedAt: string
  distros: Distro[]
  packages: PackageRecord[]
}

const distroSchema = v.object({
  id: v.picklist(distroIds),
  name: v.pipe(v.string(), v.minLength(1)),
  install: v.pipe(v.string(), v.minLength(1)),
})

export const catalogSchema = v.object({
  generatedAt: v.pipe(v.string(), v.isoTimestamp()),
  distros: v.pipe(v.array(distroSchema), v.minLength(1)),
  packages: v.pipe(
    v.array(
      v.object({
        aliases: v.pipe(
          v.array(v.pipe(v.string(), v.minLength(1))),
          v.minLength(1),
        ),
        packages: v.record(
          v.picklist(distroIds),
          v.pipe(v.string(), v.minLength(1)),
        ),
      }),
    ),
    v.minLength(1),
  ),
})

export type Lookup = {
  packages: PackageRecord[]
  unknown: string[]
}

export const distros: Distro[] = [
  { id: "ubuntu", name: "Ubuntu", install: "sudo apt install" },
  { id: "debian", name: "Debian", install: "sudo apt install" },
  { id: "fedora", name: "Fedora", install: "sudo dnf install" },
  { id: "arch", name: "Arch", install: "sudo pacman -S" },
  { id: "alpine", name: "Alpine", install: "sudo apk add" },
  { id: "opensuse", name: "openSUSE", install: "sudo zypper install" },
  { id: "gentoo", name: "Gentoo", install: "sudo emerge" },
]

export const packages: PackageRecord[] = [
  {
    aliases: ["libdbus-1.so.3", "dbus", "dbus-libs"],
    packages: {
      ubuntu: "libdbus-1-3",
      debian: "libdbus-1-3",
      fedora: "dbus-libs",
      arch: "dbus",
      alpine: "dbus-libs",
      opensuse: "libdbus-1-3",
      gentoo: "sys-apps/dbus",
    },
  },
  {
    aliases: ["glibc", "gcc-libs"],
    packages: {
      ubuntu: "libc6-dev",
      debian: "libc6-dev",
      fedora: "glibc",
      arch: "glibc",
      alpine: "musl-dev",
      opensuse: "glibc-devel",
      gentoo: "sys-libs/glibc",
    },
  },
  {
    aliases: ["git"],
    packages: {
      ubuntu: "git",
      debian: "git",
      fedora: "git",
      arch: "git",
      alpine: "git",
      opensuse: "git",
      gentoo: "dev-vcs/git",
    },
  },
  {
    aliases: ["cmake"],
    packages: {
      ubuntu: "cmake",
      debian: "cmake",
      fedora: "cmake",
      arch: "cmake",
      alpine: "cmake",
      opensuse: "cmake",
      gentoo: "dev-build/cmake",
    },
  },
  {
    aliases: ["ninja", "ninja-build"],
    packages: {
      ubuntu: "ninja-build",
      debian: "ninja-build",
      fedora: "ninja-build",
      arch: "ninja",
      alpine: "ninja",
      opensuse: "ninja",
      gentoo: "dev-build/ninja",
    },
  },
  {
    aliases: ["mold"],
    packages: {
      ubuntu: "mold",
      debian: "mold",
      fedora: "mold",
      arch: "mold",
      alpine: "mold",
      opensuse: "mold",
      gentoo: "sys-devel/mold",
    },
  },
  {
    aliases: ["clang", "clang-22"],
    packages: {
      ubuntu: "clang-22",
      debian: "clang",
      fedora: "clang",
      arch: "clang",
      alpine: "clang",
      opensuse: "clang",
      gentoo: "sys-devel/clang",
    },
  },
  {
    aliases: ["llvm", "llvm-22"],
    packages: {
      ubuntu: "llvm-22",
      debian: "llvm",
      fedora: "llvm",
      arch: "llvm",
      alpine: "llvm",
      opensuse: "llvm",
      gentoo: "sys-devel/llvm",
    },
  },
  {
    aliases: ["ccache"],
    packages: {
      ubuntu: "ccache",
      debian: "ccache",
      fedora: "ccache",
      arch: "ccache",
      alpine: "ccache",
      opensuse: "ccache",
      gentoo: "dev-util/ccache",
    },
  },
  {
    aliases: ["sdl", "sdl3", "libsdl3-dev"],
    packages: {
      ubuntu: "libsdl3-dev",
      debian: "libsdl3-dev",
      fedora: "SDL3-devel",
      arch: "sdl3",
      alpine: "sdl3-dev",
      opensuse: "SDL3-devel",
      gentoo: "media-libs/libsdl3",
    },
  },
  {
    aliases: ["sdl_image", "sdl3_image", "libsdl3-image-dev"],
    packages: {
      ubuntu: "libsdl3-image-dev",
      debian: "libsdl3-image-dev",
      fedora: "SDL3_image-devel",
      arch: "sdl3_image",
      alpine: "sdl3_image-dev",
      opensuse: "SDL3_image-devel",
      gentoo: "media-libs/sdl3_image",
    },
  },
  {
    aliases: ["sdl_ttf", "sdl3_ttf", "libsdl3-ttf-dev"],
    packages: {
      ubuntu: "libsdl3-ttf-dev",
      debian: "libsdl3-ttf-dev",
      fedora: "SDL3_ttf-devel",
      arch: "sdl3_ttf",
      alpine: "sdl3_ttf-dev",
      opensuse: "SDL3_ttf-devel",
      gentoo: "media-libs/sdl3_ttf",
    },
  },
  {
    aliases: ["freetype", "libfreetype-dev"],
    packages: {
      ubuntu: "libfreetype-dev",
      debian: "libfreetype-dev",
      fedora: "freetype",
      arch: "freetype2",
      alpine: "freetype-dev",
      opensuse: "freetype2-devel",
      gentoo: "media-libs/freetype",
    },
  },
  {
    aliases: ["bzip2", "libbz2"],
    packages: {
      ubuntu: "bzip2",
      debian: "bzip2",
      fedora: "bzip2",
      arch: "bzip2",
      alpine: "bzip2",
      opensuse: "bzip2",
      gentoo: "app-arch/bzip2",
    },
  },
  {
    aliases: ["zlib", "libz", "zlib1g-dev"],
    packages: {
      ubuntu: "zlib1g-dev",
      debian: "zlib1g-dev",
      fedora: "zlib-devel",
      arch: "zlib",
      alpine: "zlib-dev",
      opensuse: "zlib-devel",
      gentoo: "sys-libs/zlib",
    },
  },
  {
    aliases: ["sqlite3", "libsqlite3-dev"],
    packages: {
      ubuntu: "libsqlite3-dev",
      debian: "libsqlite3-dev",
      fedora: "sqlite-devel",
      arch: "sqlite",
      alpine: "sqlite-dev",
      opensuse: "sqlite3-devel",
      gentoo: "dev-db/sqlite",
    },
  },
  {
    aliases: ["vorbis", "libvorbis-dev"],
    packages: {
      ubuntu: "libvorbis-dev",
      debian: "libvorbis-dev",
      fedora: "libvorbis",
      arch: "libvorbis",
      alpine: "libvorbis-dev",
      opensuse: "libvorbis-devel",
      gentoo: "media-libs/libvorbis",
    },
  },
  {
    aliases: ["ncurses", "libncurses-dev"],
    packages: {
      ubuntu: "libncurses-dev",
      debian: "libncurses-dev",
      fedora: "ncurses",
      arch: "ncurses",
      alpine: "ncurses-dev",
      opensuse: "ncurses-devel",
      gentoo: "sys-libs/ncurses",
    },
  },
  {
    aliases: ["gettext"],
    packages: {
      ubuntu: "gettext",
      debian: "gettext",
      fedora: "gettext",
      arch: "gettext",
      alpine: "gettext",
      opensuse: "gettext-tools",
      gentoo: "sys-devel/gettext",
    },
  },
  {
    aliases: ["flac", "libflac++-dev"],
    packages: {
      ubuntu: "libflac++-dev",
      debian: "libflac++-dev",
      fedora: "flac-devel",
      arch: "flac",
      alpine: "flac-dev",
      opensuse: "flac-devel",
      gentoo: "media-libs/flac",
    },
  },
]

const tokenPattern = /[a-zA-Z][a-zA-Z0-9+_.:/-]*/g
const isVersion = (value: string) => /^v?\d+(\.\d+)*$/.test(value)

export const parsePackageInput = (value: string): string[] => {
  const seen = new Set<string>()

  for (const token of value.match(tokenPattern) ?? []) {
    const normalized = token.toLowerCase()
    if (isVersion(normalized)) continue
    seen.add(normalized)
  }

  return [...seen]
}

export const findPackages = ({
  catalog,
  query,
}: {
  catalog: PackageCatalog
  query: string
}): Lookup => {
  const aliases = new Map(
    catalog.packages.flatMap((item) =>
      item.aliases.map((alias) => [alias.toLowerCase(), item] as const)
    ),
  )
  const selected = new Set<PackageRecord>()
  const unknown: string[] = []

  for (const token of parsePackageInput(query)) {
    const item = aliases.get(token)
    if (item) selected.add(item)
    else unknown.push(token)
  }

  return { packages: [...selected], unknown }
}

export const commandsFor = ({
  distros: selectedDistros,
  packages: selectedPackages,
}: {
  distros: Distro[]
  packages: PackageRecord[]
}): { distro: Distro; command: string }[] =>
  selectedPackages.length
    ? selectedDistros.map((distro) => ({
      distro,
      command: `${distro.install} ${
        [...new Set(selectedPackages.map((item) => item.packages[distro.id]))]
          .join(" ")
      }`,
    }))
    : []

export const parseCatalog = (input: unknown): PackageCatalog =>
  validateCatalog(v.parse(catalogSchema, input) as PackageCatalog)

export const validateCatalog = (catalog: PackageCatalog): PackageCatalog => {
  if (!catalog.distros.length || !catalog.packages.length) {
    throw new Error("catalog must contain distros and packages")
  }

  const ids = new Set(catalog.distros.map((distro) => distro.id))
  if (
    ids.size !== distros.length ||
    !distros.every((distro) => ids.has(distro.id))
  ) {
    throw new Error("catalog must contain every supported distro")
  }

  for (const item of catalog.packages) {
    if (!item.aliases.length || !item.aliases.every((alias) => alias.trim())) {
      throw new Error("every package needs an alias")
    }
    for (const distro of distros) {
      if (!item.packages[distro.id]?.trim()) {
        throw new Error(`missing ${distro.id} package for ${item.aliases[0]}`)
      }
    }
  }

  return catalog
}
