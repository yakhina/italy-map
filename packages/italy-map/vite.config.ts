import { defineConfig } from "vite";

export default defineConfig({
  publicDir: false,
  build: {
    lib: {
      entry: { "italy-map": "index.ts", theme: "themes/theme.ts" },
      formats: ["es"],
      fileName: (_format, entryName) => `${entryName}.js`,
      cssFileName: "italy-map",
    },
    rollupOptions: {
      /** Leaves peer libraries and Vite asset imports for the consuming build to resolve. */
      external: (id) => ["react", "react/jsx-runtime", "react-dom", "maplibre-gl"].includes(id) || id.endsWith("?url") || id.endsWith("?worker&url"),
    },
  },
});
