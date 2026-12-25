import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

export default defineConfig({
  plugins: [
    react(),
    {
      name: "inline-configurator-styles",
      apply: "build",
      transformIndexHtml: {
        order: "post",
        handler(html, { bundle }) {
          if (!bundle) return html;
          // Keep the generated stylesheet order and leave lazy chunks external.
          return html.replace(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, (tag, href: string) => {
            const file = Object.values(bundle).find(asset => href.endsWith(`/${asset.fileName}`));
            if (file?.type !== "asset" || typeof file.source !== "string") return tag;
            return `<style>${file.source.replace(/<\/style/gi, "<\\/style")}</style>`;
          });
        },
      },
    },
  ],
  assetsInclude: ["**/*.geojson"],
  envDir: fileURLToPath(new URL("../../", import.meta.url)),
  envPrefix: ["VITE_"],
  base: process.env.GITHUB_PAGES === "true" ? "/italy-map/" : "/",
});
