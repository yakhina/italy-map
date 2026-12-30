import type { ExpressionSpecification, StyleSpecification } from "maplibre-gl";

// Protomaps omits the script tag for Latin names, including secondary local names.
function localName(suffix: string): ExpressionSpecification {
  return ["case", ["==", ["coalesce", ["get", "script" + suffix], "Latin"], "Latin"],
    ["get", "name" + suffix], null];
}

function usesName(value: unknown): boolean {
  if (typeof value === "string") return /^{name(?::[^}]+)?}$/.test(value);
  if (!Array.isArray(value)) return false;
  if (value[0] === "get") return /^name(?:[23]|:.*)?$/.test(value[1]);
  return value.some(usesName);
}

// Font stacks can be literals, expressions or overrides inside format sections.
function useRegularFont(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(useRegularFont);
  if (value && typeof value === "object" && "text-font" in value) {
    return { ...value, "text-font": useRegularFont(value["text-font"]) };
  }
  return value === "Noto Sans Italic" || value === "Noto Sans Medium" ? "Noto Sans Regular" : value;
}

export function latinBasemapLabels(style: StyleSpecification, language: "it" | "en"): StyleSpecification {
  const name: ExpressionSpecification = [
    "coalesce",
    ...(language === "it" ? [["get", "name:it"] as ExpressionSpecification] : []),
    ["get", "name:en"],
    localName(""), localName("2"), localName("3"), "",
  ];
  return {
    ...style,
    layers: style.layers.map(layer => {
      if (layer.type !== "symbol" || !layer.layout) return layer;
      const layout = { ...layer.layout };
      const field = layout["text-field"];
      if (usesName(field)) layout["text-field"] = ["to-string", name];
      else if (Array.isArray(field)) layout["text-field"] = useRegularFont(field) as typeof field;
      if (layout["text-font"]) {
        layout["text-font"] = useRegularFont(layout["text-font"]) as typeof layout["text-font"];
      }
      return { ...layer, layout };
    }),
  };
}
