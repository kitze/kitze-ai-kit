import { defineConfig } from "tsup";

export default defineConfig([
  {
    clean: false,
    dts: true,
    entry: {
      index: "src/index.ts",
      "catalog/index": "src/catalog/index.ts",
    },
    format: ["esm"],
    sourcemap: true,
    splitting: false,
    target: "es2022",
  },
  {
    banner: {
      js: '"use client";',
    },
    clean: false,
    dts: true,
    entry: {
      "react/index": "src/react/index.ts",
    },
    external: ["react", "react-dom", "react/jsx-runtime"],
    format: ["esm"],
    sourcemap: true,
    splitting: false,
    target: "es2022",
  },
]);
