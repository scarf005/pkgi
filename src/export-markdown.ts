export type MarkdownCommand = {
  distro: string
  command: string
}

const escapeCell = (value: string) =>
  value.replaceAll("|", "\\|").replaceAll("\n", " ")

export const commandTableMarkdown = (rows: MarkdownCommand[]) =>
  [
    "| Distribution | Command |",
    "| --- | --- |",
    ...rows.map(
      ({ distro, command }) =>
        `| ${escapeCell(distro)} | \`${escapeCell(command).replaceAll(
          "`",
          "\\`",
        )}\` |`,
    ),
  ].join("\n")
