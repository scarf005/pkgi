# pkgi

Find package-manager commands for shared libraries and build dependencies.

## Run

[Deno v2.0.0 or later required.](https://docs.deno.com/runtime/getting_started/installation/)

```sh
just cache
deno task dev
```

`just cache` requires `gzip` and `zstd`. It downloads current official
repository metadata, writes `cache/catalog.json`, and keeps the previous catalog
when a source fails.

Enter package names separated by spaces, commas, or lines. Exact matches take
precedence. A single unambiguous typo match is used and shown in the result;
ambiguous matches do not produce an install command

Search input is debounced for 200 ms and stored in `?q=`. Visible distributions
are stored in `?d=`. Fuzzy candidate ranking runs in a Web Worker with
[WebAssembly Nucleo matcher](https://www.npmjs.com/package/nucleo-matcher-wasm)

## Sources

The catalog contains package names and published library/provider aliases for
[Ubuntu Noble](https://archive.ubuntu.com/ubuntu/dists/noble/),
[Debian stable](https://deb.debian.org/debian/dists/stable/),
[Fedora 42](https://download.fedoraproject.org/pub/fedora/linux/releases/42/Everything/x86_64/os/),
[Arch Linux](https://geo.mirror.pkgbuild.com/),
[Alpine edge](https://dl-cdn.alpinelinux.org/alpine/edge/main/x86_64/),
[openSUSE Tumbleweed](https://download.opensuse.org/tumbleweed/repo/oss/), and
the
[Gentoo 23.0 amd64 binhost](https://distfiles.gentoo.org/releases/amd64/binpackages/23.0/x86-64/).
File-provider data is unavailable from selected Alpine and Gentoo metadata, so
those results remain unavailable instead of being guessed.

`cache/catalog.json` is intentionally ignored by Git. A local run currently
produces roughly 530,000 aliases and a 34 MB JSON file.

## Cache and release

The daily [cache workflow](.github/workflows/cache.yml) validates and uploads
`cache/catalog.json` as `package-cache`. The manual
[deploy workflow](.github/workflows/release.yml) downloads the latest successful
artifact, rejects a catalog older than 48 hours, and deploys to
[pkgi.pages.dev](https://pkgi.pages.dev)

Set `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` as repository secrets
before running it

## Checks

```sh
deno fmt --check
deno task test
deno task check
deno task build
deno task bench
```
