import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const outputUrl = new URL("../dist/theme.js", import.meta.url).href;
const outputPath = fileURLToPath(new URL("../dist/themes.css", import.meta.url));
const sourceCss = await readFile(new URL("../themes/design_tokens.css", import.meta.url), "utf8");
const { themeStyles, themeToCssVariables } = await import(outputUrl);

function renderVariables(styles) {
  return Object.entries(themeToCssVariables(styles))
    .map(([name, value]) => `  ${name}: ${value};`)
    .join("\n");
}

const sections = [
  `:root {\n${renderVariables(themeStyles.celeste)}\n}`,
  ...Object.entries(themeStyles).map(([key, styles]) =>
    `[data-italy-map-theme="${key}"] {\n${renderVariables(styles)}\n}`,
  ),
];

await writeFile(outputPath, `${sourceCss.trim()}\n\n${sections.join("\n\n")}\n`, "utf8");
