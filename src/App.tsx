import * as v from "@valibot/valibot"
import { useSearchParams } from "@solidjs/router"
import {
  createEffect,
  createMemo,
  createResource,
  createSignal,
  For,
  onCleanup,
  Show,
} from "solid-js"
import {
  type DistroId,
  distroIds,
  distros,
  type PackageCatalog,
  parseCatalog,
} from "./catalog.ts"
import { commandTableMarkdown } from "./export-markdown.ts"
import { commandTableSvg } from "./export-svg.ts"
import { searchCommands } from "./search.ts"
import "./App.css"

const debounceMs = 200

const fetchCatalog = async (): Promise<PackageCatalog> => {
  const response = await fetch("./catalog.json")
  if (!response.ok) throw new Error("Package cache is unavailable")
  return parseCatalog(await response.json())
}

const settingsSchema = v.array(v.picklist(distroIds))
const defaultVisibleDistros = () => new Set(distros.map((distro) => distro.id))
const visibleFromUrl = (value: string | undefined) => {
  if (!value) return defaultVisibleDistros()
  if (value === "-") return new Set<DistroId>()
  const parsed = v.safeParse(settingsSchema, value.split(","))
  return parsed.success
    ? new Set(parsed.output as DistroId[])
    : defaultVisibleDistros()
}

const App = () => {
  let settings: HTMLDialogElement | undefined
  const [params, setParams] = useSearchParams<{ q?: string; d?: string }>()
  const query = () => params.q ?? ""
  const visible = createMemo(() => visibleFromUrl(params.d))
  const [debouncedQuery, setDebouncedQuery] = createSignal(query())
  const [catalog] = createResource(fetchCatalog)
  createEffect(() => {
    const value = query()
    const timeout = setTimeout(() => setDebouncedQuery(value), debounceMs)
    onCleanup(() => clearTimeout(timeout))
  })
  const [commands] = createResource(
    () => ({ query: debouncedQuery(), visible: [...visible()] }),
    ({ query, visible }) =>
      query.trim() ? searchCommands({ query, visible }) : [],
  )
  const currentCommands = () =>
    query() === debouncedQuery() ? (commands() ?? []) : []
  const resolvedCommands = createMemo(() =>
    currentCommands().filter(({ command }) => command),
  )
  const fuzzyMatches = createMemo(() =>
    currentCommands().flatMap(({ distro, matches }) =>
      matches
        .filter(({ fuzzy }) => fuzzy)
        .map(({ input, matched }) => `${input} → ${matched} (${distro.name})`),
    ),
  )
  const unavailable = createMemo(() =>
    currentCommands()
      .filter(({ unavailable }) => unavailable.length)
      .map(
        ({ distro, unavailable }) =>
          `${distro.name}: ${unavailable.join(", ")}`,
      ),
  )
  const svg = createMemo(() =>
    commandTableSvg(
      resolvedCommands().flatMap(({ distro, command }) =>
        command ? [{ distro: distro.name, command }] : [],
      ),
    ),
  )
  const svgUrl = createMemo(
    () => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg())}`,
  )
  const markdownTable = createMemo(() =>
    resolvedCommands().flatMap(({ distro, command }) =>
      command ? [{ distro: distro.name, command }] : [],
    ),
  )
  const [showSvgPreview, setShowSvgPreview] = createSignal(false)
  const [copyStatus, setCopyStatus] = createSignal<"idle" | "copied" | "error">(
    "idle",
  )
  const copyMarkdownTable = async () => {
    try {
      await navigator.clipboard.writeText(commandTableMarkdown(markdownTable()))
      setCopyStatus("copied")
    } catch {
      setCopyStatus("error")
    }
  }
  const updateDistro = ({ id, shown }: { id: DistroId; shown: boolean }) => {
    const next = new Set(visible())
    if (shown) next.add(id)
    else next.delete(id)
    const encoded =
      next.size === distroIds.length
        ? null
        : next.size
          ? [...next].join(",")
          : "-"
    setParams({ d: encoded }, { replace: true })
  }

  return (
    <main>
      <header>
        <h1>pkgi</h1>
        <button
          type="button"
          aria-label="Choose distributions"
          title="Choose distributions"
          onClick={() => settings?.showModal()}
        >
          ⚙
        </button>
      </header>

      <section aria-labelledby="prompt-title">
        <h2 id="prompt-title">Package install commands</h2>
        <form onSubmit={(event) => event.preventDefault()}>
          <label for="packages">Packages</label>
          <textarea
            id="packages"
            autofocus
            rows="3"
            placeholder="libdbus-1.so.3 or cmake ninja-build"
            value={query()}
            onInput={(event) =>
              setParams(
                { q: event.currentTarget.value || null },
                {
                  replace: true,
                },
              )
            }
          />
        </form>
      </section>

      <Show when={query().trim() && query() !== debouncedQuery()}>
        <p aria-live="polite">Searching…</p>
      </Show>
      <Show when={catalog.loading}>
        <p aria-live="polite">Loading package cache…</p>
      </Show>
      <Show when={catalog.error || commands.error}>
        <p role="alert">
          Package search is unavailable. Run <code>just cache</code>.
        </p>
      </Show>
      <Show when={catalog() && !query().trim()}>
        <p>Enter package names separated by spaces, commas, or lines.</p>
      </Show>
      <Show when={fuzzyMatches().length}>
        <p role="status">Fuzzy matches: {fuzzyMatches().join(", ")}</p>
      </Show>
      <Show when={unavailable().length}>
        <p role="status">
          No unambiguous command for: {unavailable().join("; ")}
        </p>
      </Show>
      <Show when={resolvedCommands().length}>
        <section aria-labelledby="commands-title">
          <h2 id="commands-title">Install</h2>
          <table>
            <thead>
              <tr>
                <th scope="col">Distribution</th>
                <th scope="col">Command</th>
              </tr>
            </thead>
            <tbody>
              <For each={resolvedCommands()}>
                {({ distro, command }) => (
                  <tr>
                    <th scope="row">{distro.name}</th>
                    <td>
                      <code>{command}</code>
                    </td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
          <p>
            <a href={svgUrl()} download="pkgi.svg">
              Download SVG table
            </a>{" "}
            <button
              class="copy-markdown-button"
              type="button"
              title="copy markdown table"
              aria-label="copy markdown table"
              onClick={copyMarkdownTable}
            >
              <svg viewBox="0 0 256 256" aria-hidden="true">
                <rect
                  width="152"
                  height="152"
                  x="56"
                  y="56"
                  fill="none"
                  stroke="currentColor"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="16"
                  rx="8"
                />
                <path
                  fill="none"
                  stroke="currentColor"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="16"
                  d="M56 168h-8a8 8 0 0 1-8-8V48a8 8 0 0 1 8-8h112a8 8 0 0 1 8 8v8"
                />
              </svg>
            </button>{" "}
            <button
              type="button"
              aria-expanded={showSvgPreview()}
              aria-controls="svg-preview"
              onClick={() => setShowSvgPreview((shown) => !shown)}
            >
              {showSvgPreview() ? "Hide SVG preview" : "Preview SVG"}
            </button>
          </p>
          <Show when={copyStatus() !== "idle"}>
            <small role="status">
              {copyStatus() === "copied"
                ? "Markdown table copied"
                : "Could not copy Markdown table"}
            </small>
          </Show>
          <Show when={showSvgPreview()}>
            <figure id="svg-preview">
              <img src={svgUrl()} alt="Package installation commands" />
            </figure>
          </Show>
        </section>
      </Show>

      <footer>
        <Show when={catalog()}>
          {(data) => <small>Cache: {data().generatedAt.slice(0, 10)}</small>}
        </Show>
      </footer>

      <dialog ref={settings}>
        <form method="dialog">
          <header>
            <h2>Distributions</h2>
            <button type="submit" aria-label="Close settings">
              ×
            </button>
          </header>
          <fieldset>
            <legend>Show commands for</legend>
            <For each={catalog()?.distros ?? distros}>
              {(distro) => (
                <label>
                  <input
                    type="checkbox"
                    checked={visible().has(distro.id)}
                    onChange={(event) =>
                      updateDistro({
                        id: distro.id,
                        shown: event.currentTarget.checked,
                      })
                    }
                  />
                  {distro.name}
                </label>
              )}
            </For>
          </fieldset>
        </form>
      </dialog>
    </main>
  )
}

export default App
