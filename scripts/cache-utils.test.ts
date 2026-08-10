import { assertEquals } from "jsr:@std/assert@1"
import { providerAlias } from "./cache-utils.ts"

Deno.test("normalizes RPM shared-library provider metadata", () => {
  assertEquals(providerAlias("libdbus-1.so.3()(64bit)"), "libdbus-1.so.3")
})

Deno.test("normalizes Alpine shared-library provider metadata", () => {
  assertEquals(providerAlias("so:libdbus-1.so.3=1.14.10-r0"), "libdbus-1.so.3")
})
