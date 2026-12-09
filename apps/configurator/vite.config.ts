import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

export default defineConfig({
  plugins: [react()],
  assetsInclude: ["**/*.geojson"],
  envDir: fileURLToPath(new URL("../../", import.meta.url)),
  envPrefix: ["VITE_", "NEXT_PUBLIC_GOOGLE_MAPS_API_KEY"],
  base: process.env.GITHUB_PAGES === "true" ? "/italy-map/" : "/",
});
