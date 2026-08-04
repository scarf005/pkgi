import { assertEquals, assertThrows } from "jsr:@std/assert@1"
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
      "libdbus-1.so.3": distro.id === "fedora" ? "dbus-libs" : "libdbus-1-3",
    },
    fuzzy: { cm: ["cmake"] },
  })),
}

Deno.test("parses a CMake-style multi-package input without versions", () => {
  assertEquals(
    parsePackageInput("cmake >= 3.2.4\nlibdbus-1.so.3, cmake"),
    ["cmake", "libdbus-1.so.3"],
  )
})

Deno.test("builds a command per distro for multiple packages", () => {
  const commands = resolveCommands({
    catalog,
    query: "cmake libdbus-1.so.3",
    visible: new Set(["ubuntu", "fedora"]),
  })
  assertEquals(commands.map(({ command }) => command), [
    "sudo apt install cmake libdbus-1-3",
    "sudo dnf install cmake dbus-libs",
  ])
})

Deno.test("uses one unambiguous fuzzy match", () => {
  const commands = resolveCommands({
    catalog,
    query: "cmkae",
    visible: new Set(["ubuntu"]),
  })
  assertEquals(commands[0].matches, [{
    input: "cmkae",
    matched: "cmake",
    packageName: "cmake",
    fuzzy: true,
  }])
})

Deno.test("falls back to safe matching when candidate search has no result", () => {
  const commands = resolveCommands({
    catalog,
    query: "cmkae",
    visible: new Set(["ubuntu"]),
    fuzzyCandidates: () => [],
  })
  assertEquals(commands[0].command, "sudo apt install cmake")
})

Deno.test("does not fuzzy match short aliases", () => {
  const commands = resolveCommands({
    catalog,
    query: "cmak",
    visible: new Set(["ubuntu"]),
  })
  assertEquals(commands[0].command, undefined)
})

Deno.test("does not create a partial command", () => {
  const commands = resolveCommands({
    catalog,
    query: "cmake absent",
    visible: new Set(["ubuntu"]),
  })
  assertEquals(commands[0].command, undefined)
  assertEquals(commands[0].unavailable, ["absent"])
})

Deno.test("rejects malformed cached JSON", () => {
  assertThrows(
    () => parseCatalog({ ...catalog, generatedAt: "invalid" }),
    Error,
  )
})
