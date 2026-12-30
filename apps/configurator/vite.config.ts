import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { fileURLToPath } from "node:url";

function basemapPreload(): Plugin {
  let enabled = false;
  return {
    name: "basemap-preload",
    configResolved(config) {
      enabled = Boolean(config.env.VITE_PROTOMAPS_KEY?.trim());
    },
    transformIndexHtml(html) {
      return enabled ? html.replace('id="map-preloads"', 'id="map-preloads" data-basemap') : html;
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    basemapPreload(),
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
