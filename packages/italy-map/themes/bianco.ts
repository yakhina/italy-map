import type { ItalyMapStyles } from "../types";

export const biancoStyles = {
  stylesKey: "bianco",
  stylesName: "Bianco",
  basemap: "white",
  background: { color: "#ffffff", opacity: 0 },
  country: {
    fill: "#ffffff",
    fillOpacity: 0.2,
    selectedFill: "rgba(77, 77, 77, 0.2)",
    territoryLabels: {
      textColor: "#31373c",
      hoverTextColor: "#31373c",
      textSize: 12,
      textSizeByZoom: ["interpolate", ["linear"], ["zoom"], 4, ["*", ["get", "textScale"], 5.5], 6, ["*", ["get", "textScale"], 15]],
      show: false,
      font: "Noto Sans Regular",
    },
  },
  regions: {
    fill: "#ffffff",
    fillOpacity: 0.2,
    selectedFill: "rgba(77, 77, 77, 0.2)",
    border: "#4e5459",
    borderWidth: 1,
    borderStyle: "solid",
    borderDashArray: [2, 2],
    borderOpacity: 1,
    territoryLabels: {
      textColor: "#31373c",
      hoverTextColor: "#31373c",
      textSize: 12,
      textSizeByZoom: ["interpolate", ["linear"], ["zoom"], 4, ["*", ["get", "textScale"], 5.5], 6, ["*", ["get", "textScale"], 15]],
      show: true,
      font: "Noto Sans Regular",
    },
  },
  provinces: {
    fill: "#ffffff",
    fillOpacity: 0.2,
    selectedFill: "rgba(77, 77, 77, 0.2)",
    border: "#737a80",
    borderWidth: 0.7,
    borderStyle: "solid",
    borderDashArray: [2, 2],
    borderOpacity: 0.9,
    territoryLabels: { textColor: "#42484d", hoverTextColor: "#42484d", textSize: 12, show: true, font: "Noto Sans Regular" },
  },
  comuni: {
    fill: "#ffffff",
    fillOpacity: 0.2,
    selectedFill: "rgba(216, 221, 225, 0.2)",
    border: "#8c9297",
    borderWidth: 0.5,
    borderStyle: "solid",
    borderDashArray: [2, 2],
    borderOpacity: 0.55,
    territoryLabels: { textColor: "#42484d", hoverTextColor: "#ffffff", textSize: 12, show: true, font: "Noto Sans Regular" },
  },
  rendering: { hiddenFillOpacity: 0, minStyleValue: 0 },
  points: { color: "#30363b", radius: 3, selectedColor: "#111518", strokeColor: "#ffffff", strokeWidth: 1.2, hitRadius: 10 },
} satisfies ItalyMapStyles;

/** @deprecated Use biancoStyles. */
export const whiteStyles = biancoStyles;
