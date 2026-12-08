import { defineConfig } from "vite-plus"
import solid from "vite-plugin-solid"
import wasm from "vite-plugin-wasm"

// https://vite.dev/config/
export default defineConfig({
  base: "./",
  publicDir: "cache",
  plugins: [solid(), wasm()],
  worker: { format: "es", plugins: () => [solid(), wasm()] },
  fmt: { semi: false, printWidth: 80 },
  lint: {
    ignorePatterns: ["dist/**", "cache/**"],
    options: { typeAware: true, typeCheck: true },
  },
  test: {
    environment: "node",
    testTimeout: 300_000,
    benchmark: { include: ["bench/**/*.ts"] },
  },
  staged: { "*": "vp check --no-error-on-unmatched-pattern" },
})
