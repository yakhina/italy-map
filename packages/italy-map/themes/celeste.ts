import type { ItalyMapStyles } from "../types";

export const celesteStyles = {
  stylesKey: "celeste",
  stylesName: "Celeste",
  basemap: "none",
  background: { color: "#a9dcf4", opacity: 1 },
  country: {
    fill: "#fbfdff",
    fillOpacity: 1,
    selectedFill: "#0877c9",
    territoryLabels: {
      textColor: "#102d61",
      hoverTextColor: "#fbfdff",
      textSize: 12,
      textSizeByZoom: ["interpolate", ["linear"], ["zoom"], 4, ["*", ["get", "textScale"], 5.5], 6, ["*", ["get", "textScale"], 15]],
      show: true,
      font: "Noto Sans Regular",
    },
  },
  regions: {
    fill: "#fbfdff",
    fillOpacity: 1,
    selectedFill: "#0877c9",
    border: "#102d61",
    borderWidth: 1,
    borderStyle: "solid",
    borderDashArray: [2, 2],
    borderOpacity: 1,
    territoryLabels: {
      textColor: "#102d61",
      hoverTextColor: "#fbfdff",
      textSize: 12,
      textSizeByZoom: ["interpolate", ["linear"], ["zoom"], 4, ["*", ["get", "textScale"], 5.5], 6, ["*", ["get", "textScale"], 15]],
      show: true,
      font: "Noto Sans Regular",
    },
  },
  provinces: {
    fill: "#fbfdff",
    fillOpacity: 1,
    selectedFill: "#0877c9",
    border: "#168bd4",
    borderWidth: 0.8,
    borderStyle: "solid",
    borderDashArray: [2, 2],
    borderOpacity: 0.95,
    territoryLabels: { textColor: "#102d61", hoverTextColor: "#fbfdff", textSize: 12, show: true, font: "Noto Sans Regular" },
  },
  comuni: {
    fill: "#fbfdff",
    fillOpacity: 1,
    selectedFill: "#0877c9",
    border: "#168bd4",
    borderWidth: 0.7,
    borderStyle: "dashed",
    borderDashArray: [1, 1],
    borderOpacity: 0.6,
    territoryLabels: { textColor: "#102d61", hoverTextColor: "#fbfdff", textSize: 12, show: true, font: "Noto Sans Regular" },
  },
  rendering: { hiddenFillOpacity: 0, minStyleValue: 0 },
  points: { color: "#102d61", radius: 3, selectedColor: "#0877c9", strokeColor: "#fbfdff", strokeWidth: 1.2, hitRadius: 10 },
} satisfies ItalyMapStyles;

/** @deprecated Use celesteStyles. */
export const levanteStyles = celesteStyles;
