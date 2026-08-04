import { defineConfig } from "vite"
import deno from "@deno/vite-plugin"
import solid from "vite-plugin-solid"
import wasm from "vite-plugin-wasm"

// https://vite.dev/config/
export default defineConfig({
  base: "./",
  publicDir: "cache",
  plugins: [deno(), solid(), wasm()],
  worker: { format: "es", plugins: () => [deno(), solid(), wasm()] },
})
