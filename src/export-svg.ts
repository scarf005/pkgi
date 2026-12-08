export type SvgCommand = {
  distro: string
  command: string
}

const escapeXml = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;")

export const commandTableSvg = (rows: SvgCommand[]) => {
  const padding = 24
  const lineHeight = 28
  const width = Math.max(
    640,
    ...rows.map(({ command }) => command.length * 8 + 220),
  )
  const height = padding * 2 + lineHeight * (rows.length + 1)
  const body = rows
    .map(({ distro, command }, index) => {
      const y = padding + lineHeight * (index + 2)
      return `<text x="${padding}" y="${y}">${escapeXml(
        distro,
      )}</text><text x="180" y="${y}">${escapeXml(command)}</text>`
    })
    .join("")

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Package installation commands"><style>text{font:16px ui-monospace,SFMono-Regular,Menlo,monospace;fill:#111}text:first-child{font-weight:700}</style><rect width="100%" height="100%" fill="#fff"/><text x="${padding}" y="${
    padding + lineHeight
  }">Distribution</text><text x="180" y="${
    padding + lineHeight
  }">Command</text>${body}</svg>`
}
