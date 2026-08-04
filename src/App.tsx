import * as v from "@valibot/valibot"
import { createMemo, createResource, createSignal, For, Show } from "solid-js"
import {
  type DistroId,
  distroIds,
  distros,
  type PackageCatalog,
  parseCatalog,
  resolveCommands,
} from "./catalog.ts"
import { commandTableSvg } from "./export-svg.ts"
import "./App.css"

const settingsKey = "pkgi-visible-distros"

const fetchCatalog = async (): Promise<PackageCatalog> => {
  const response = await fetch("./catalog.json")
  if (!response.ok) throw new Error("Package cache is unavailable")
  return parseCatalog(await response.json())
}

const settingsSchema = v.array(v.picklist(distroIds))
const defaultVisibleDistros = () => new Set(distros.map((distro) => distro.id))

const initialVisibleDistros = () => {
  const stored = localStorage.getItem(settingsKey)
  if (!stored) return defaultVisibleDistros()

  try {
    const parsed = v.safeParse(settingsSchema, JSON.parse(stored))
    if (parsed.success) return new Set(parsed.output as DistroId[])
  } catch {
    // Invalid browser storage falls back to the complete catalog.
  }

  return defaultVisibleDistros()
}

const App = () => {
  let settings: HTMLDialogElement | undefined
  const [query, setQuery] = createSignal("")
  const [visible, setVisible] = createSignal(initialVisibleDistros())
  const [catalog] = createResource(fetchCatalog)
  const commands = createMemo(() => {
    const data = catalog()
    return data
      ? resolveCommands({ catalog: data, query: query(), visible: visible() })
      : []
  })
  const resolvedCommands = createMemo(() =>
    commands().filter(({ command }) => command)
  )
  const fuzzyMatches = createMemo(() =>
    commands().flatMap(({ distro, matches }) =>
      matches.filter(({ fuzzy }) => fuzzy).map(({ input, matched }) =>
        `${input} → ${matched} (${distro.name})`
      )
    )
  )
  const unavailable = createMemo(() =>
    commands()
      .filter(({ unavailable }) => unavailable.length)
      .map(({ distro, unavailable }) =>
        `${distro.name}: ${unavailable.join(", ")}`
      )
  )
  const svg = createMemo(() =>
    commandTableSvg(
      resolvedCommands().flatMap(({ distro, command }) =>
        command ? [{ distro: distro.name, command }] : []
      ),
    )
  )
  const updateDistro = ({ id, shown }: { id: DistroId; shown: boolean }) => {
    const next = new Set(visible())
    if (shown) next.add(id)
    else next.delete(id)
    setVisible(next)
    localStorage.setItem(settingsKey, JSON.stringify([...next]))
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
            onInput={(event) => setQuery(event.currentTarget.value)}
          />
        </form>
      </section>

      <Show when={catalog.loading}>
        <p aria-live="polite">Loading package cache…</p>
      </Show>
      <Show when={catalog.error}>
        <p role="alert">
          Package cache is unavailable. Run <code>just cache</code>.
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
            <a
              href={`data:image/svg+xml;charset=utf-8,${
                encodeURIComponent(svg())
              }`}
              download="pkgi.svg"
            >
              Download SVG table
            </a>
          </p>
        </section>
      </Show>

      <footer>
        <Show when={catalog()}>
          {(data) => (
            <small>
              Cache: {new Date(data().generatedAt).toLocaleDateString()}
            </small>
          )}
        </Show>
      </footer>

      <dialog ref={settings}>
        <form method="dialog">
          <header>
            <h2>Distributions</h2>
            <button type="submit" aria-label="Close settings">×</button>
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
                      })}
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
