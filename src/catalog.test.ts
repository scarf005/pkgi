import { test } from "vite-plus/test"
import { assertEquals, assertThrows } from "@std/assert"
import {
  distros,
  type PackageCatalog,
  parseCatalog,
  parsePackageInput,
  resolveCommands,
} from "./catalog.ts"

const catalog: PackageCatalog = {
  schemaVersion: 1,
  generatedAt: "2026-01-01T00:00:00.000Z",
  sources: distros.map((distro) => ({
    id: distro.id,
    url: "https://example.com/catalog",
    fetchedAt: "2026-01-01T00:00:00.000Z",
    entries: 2,
  })),
  distros: distros.map((distro) => ({
    ...distro,
    index: {
      cmake: "cmake",
      "libdbus-1.so.3":
        distro.id === "fedora" || distro.id === "alpine"
          ? "dbus-libs"
          : distro.id === "arch"
            ? "dbus"
            : distro.id === "gentoo"
              ? "sys-apps/dbus"
              : "libdbus-1-3",
    },
    fuzzy: { cm: ["cmake"], li: ["libdbus-1.so.3"] },
  })),
}

test("parses a CMake-style multi-package input without versions", () => {
  assertEquals(parsePackageInput("cmake >= 3.2.4\nlibdbus-1.so.3, cmake"), [
    "cmake",
    "libdbus-1.so.3",
  ])
})

test("builds a command per distro for multiple packages", () => {
  const commands = resolveCommands({
    catalog,
    query: "cmake libdbus-1.so.3",
    visible: new Set(["ubuntu", "fedora"]),
  })
  assertEquals(
    commands.map(({ command }) => command),
    ["sudo apt install cmake libdbus-1-3", "sudo dnf install cmake dbus-libs"],
  )
})

test("resolves a shared-library prefix for every distro", () => {
  const commands = resolveCommands({
    catalog,
    query: "libdbus",
    visible: new Set(distros.map(({ id }) => id)),
  })
  assertEquals(
    commands.map(({ command }) => command),
    [
      "sudo apt install libdbus-1-3",
      "sudo apt install libdbus-1-3",
      "sudo dnf install dbus-libs",
      "sudo pacman -S dbus",
      "sudo apk add dbus-libs",
      "sudo zypper install libdbus-1-3",
      "sudo emerge sys-apps/dbus",
    ],
  )
})

test("uses one unambiguous fuzzy match", () => {
  const commands = resolveCommands({
    catalog,
    query: "cmkae",
    visible: new Set(["ubuntu"]),
  })
  assertEquals(commands[0].matches, [
    {
      input: "cmkae",
      matched: "cmake",
      packageName: "cmake",
      fuzzy: true,
    },
  ])
})

test("falls back to safe matching when candidate search has no result", () => {
  const commands = resolveCommands({
    catalog,
    query: "cmkae",
    visible: new Set(["ubuntu"]),
    fuzzyCandidates: () => [],
  })
  assertEquals(commands[0].command, "sudo apt install cmake")
})

test("does not fuzzy match short aliases", () => {
  const commands = resolveCommands({
    catalog,
    query: "cmak",
    visible: new Set(["ubuntu"]),
  })
  assertEquals(commands[0].command, undefined)
})

test("does not create a partial command", () => {
  const commands = resolveCommands({
    catalog,
    query: "cmake absent",
    visible: new Set(["ubuntu"]),
  })
  assertEquals(commands[0].command, undefined)
  assertEquals(commands[0].unavailable, ["absent"])
})

test("rejects malformed cached JSON", () => {
  assertThrows(
    () => parseCatalog({ ...catalog, generatedAt: "invalid" }),
    Error,
  )
})
