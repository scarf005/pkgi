# pkgi

Find package-manager commands for shared libraries and build dependencies.

## Run

[Deno v2.0.0 or later required.](https://docs.deno.com/runtime/getting_started/installation/)

```sh
just cache
deno task dev
```

Enter package names separated by spaces, commas, or lines. Version constraints
are ignored, so a CMake prerequisite list such as `cmake >= 3.2.4` works as
input.

The catalog includes Ubuntu, Debian, Fedora, Arch, Alpine, openSUSE, and Gentoo
commands. Use the gear button to select the distributions shown. Download the
current result as an SVG table from the result view.

## Cache and release

`just cache` queries the [CMake prerequisite source](https://docs.cataclysmbn.org/dev/guides/building/cmake/), validates the catalog, and writes `cache/catalog.json`. The daily [cache workflow](.github/workflows/cache.yml) publishes that file as `package-cache`. The manual [release workflow](.github/workflows/release.yml)
downloads the newest successful cache artifact and deploys the built site to
GitHub Pages.

## Checks

```sh
deno fmt --check
deno task test
deno task check
deno task build
```
