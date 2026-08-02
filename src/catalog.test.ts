import { assertEquals, assertThrows } from "jsr:@std/assert@1"
import {
  commandsFor,
  distros,
  findPackages,
  type PackageCatalog,
  parseCatalog,
  parsePackageInput,
  validateCatalog,
} from "./catalog.ts"

const catalog: PackageCatalog = {
  generatedAt: "2026-01-01T00:00:00.000Z",
  distros,
  packages: [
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
      aliases: ["libdbus-1.so.3"],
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
  ],
}

Deno.test("parses a CMake-style multi-package input without versions", () => {
  assertEquals(
    parsePackageInput("cmake >= 3.2.4\nlibdbus-1.so.3, cmake"),
    ["cmake", "libdbus-1.so.3"],
  )
})

Deno.test("builds one command per selected distro", () => {
  const lookup = findPackages({
    catalog,
    query: "cmake libdbus-1.so.3 absent",
  })
  assertEquals(lookup.unknown, ["absent"])
  assertEquals(
    commandsFor({
      distros: [catalog.distros[0], catalog.distros[2]],
      packages: lookup.packages,
    }),
    [
      {
        distro: catalog.distros[0],
        command: "sudo apt install cmake libdbus-1-3",
      },
      {
        distro: catalog.distros[2],
        command: "sudo dnf install cmake dbus-libs",
      },
    ],
  )
})

Deno.test("rejects malformed cached JSON", () => {
  assertThrows(
    () => parseCatalog({ ...catalog, generatedAt: "invalid" }),
    Error,
  )
})

Deno.test("does not render commands without a package", () => {
  assertEquals(commandsFor({ distros, packages: [] }), [])
})

Deno.test("rejects a package missing a distro command", () => {
  const invalid = structuredClone(catalog)
  invalid.packages[0].packages.arch = ""
  assertThrows(() => validateCatalog(invalid), Error, "missing arch package")
})
