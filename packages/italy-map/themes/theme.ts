import type { ItalyMapStyles } from "../types";
import type { ItalyMapThemeId } from "./types";
import { neroStyles } from "./nero";
import { biancoStyles } from "./bianco";
import { cartaStyles } from "./carta";
import { celesteStyles } from "./celeste";
import { notturnoStyles } from "./notturno";

export const themeStyles = {
  nero: neroStyles,
  bianco: biancoStyles,
  celeste: celesteStyles,
  carta: cartaStyles,
  notturno: notturnoStyles,
} satisfies Record<ItalyMapThemeId, ItalyMapStyles>;

const cssLengthProperties = new Set([
  "borderWidth",
  "textSize",
  "radius",
  "strokeWidth",
  "hitRadius",
]);

function kebabCase(value: string): string {
  return value.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`);
}

/** Converts CSS-compatible values in a map theme to CSS custom properties. */
export function themeToCssVariables(styles: ItalyMapStyles): Record<string, string> {
  const variables: Record<string, string> = {};

  function visit(value: unknown, path: string[]) {
    if (value == null || path.at(-1) === "textSizeByZoom") return;
    if (Array.isArray(value)) {
      variables[`--italy-map-${path.map(kebabCase).join("-")}`] = value.join(" ");
      return;
    }
    if (typeof value === "object") {
      for (const [key, nestedValue] of Object.entries(value)) {
        visit(nestedValue, [...path, key]);
      }
      return;
    }
    if (path.length === 1 && (path[0] === "stylesKey" || path[0] === "stylesName")) return;

    const property = path.at(-1) ?? "";
    const cssValue = typeof value === "number" && cssLengthProperties.has(property)
      ? `${value}px`
      : String(value);
    variables[`--italy-map-${path.map(kebabCase).join("-")}`] = cssValue;
  }

  visit(styles, []);
  return variables;
}

/** Applies a built-in theme's CSS variables to an element or the document root. */
export function applyTheme(
  stylesKey: string,
  target: HTMLElement = document.documentElement,
): void {
  const styles = themeStyles[stylesKey as ItalyMapThemeId];
  if (!styles) throw new RangeError(`Unknown Italy Map theme: ${stylesKey}`);

  for (const [name, value] of Object.entries(themeToCssVariables(styles))) {
    target.style.setProperty(name, value);
  }
  target.dataset.italyMapTheme = stylesKey;
}
