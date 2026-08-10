import { assertEquals } from "jsr:@std/assert@1"
import { commandTableMarkdown } from "./export-markdown.ts"

Deno.test("exports install commands as a Markdown table", () => {
  assertEquals(
    commandTableMarkdown([
      { distro: "Fedora", command: "sudo dnf install dbus-libs" },
    ]),
    "| Distribution | Command |\n| --- | --- |\n| Fedora | `sudo dnf install dbus-libs` |",
  )
})

Deno.test("escapes Markdown table cells", () => {
  assertEquals(
    commandTableMarkdown([{ distro: "A|B", command: "install\n<pkg>" }]),
    "| Distribution | Command |\n| --- | --- |\n| A\\|B | `install <pkg>` |",
  )
})
