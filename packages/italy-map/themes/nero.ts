import type { ItalyMapStyles } from "../types";

export const neroStyles = {
  stylesKey: "nero",
  stylesName: "Nero",
  basemap: "black",
  background: { color: "#07090b", opacity: 0.2 },
  country: {
    fill: "rgba(216, 216, 216, 0.2)",
    fillOpacity: 0.2,
    selectedFill: "rgba(216, 224, 229, 0.2)",
    territoryLabels: {
      textColor: "#d8dde1",
      hoverTextColor: "#24272a",
      textSize: 12,
      textSizeByZoom: ["interpolate", ["linear"], ["zoom"], 4, ["*", ["get", "textScale"], 5.5], 6, ["*", ["get", "textScale"], 15]],
      show: true,
      font: "Noto Sans Regular",
    },
  },
  regions: {
    fill: "#24272a",
    fillOpacity: 0.2,
    selectedFill: "rgba(216, 221, 225, 0.2)",
    border: "#aeb4b9",
    borderWidth: 1,
    borderStyle: "solid",
    borderDashArray: [2, 2],
    borderOpacity: 1,
    territoryLabels: {
      textColor: "#d8dde1",
      hoverTextColor: "#24272a",
      textSize: 12,
      textSizeByZoom: ["interpolate", ["linear"], ["zoom"], 4, ["*", ["get", "textScale"], 5.5], 6, ["*", ["get", "textScale"], 15]],
      show: true,
      font: "Noto Sans Regular",
    },
  },
  provinces: {
    fill: "#24272a",
    fillOpacity: 0.2,
    selectedFill: "rgba(255, 255, 255, 0.2)",
    border: "#aeb4b9",
    borderWidth: 0.8,
    borderStyle: "solid",
    borderDashArray: [2, 2],
    borderOpacity: 0.9,
    territoryLabels: { textColor: "#d8dde1", hoverTextColor: "#24272a", textSize: 12, show: true, font: "Noto Sans Regular" },
  },
  comuni: {
    fill: "#24272a",
    fillOpacity: 0.2,
    selectedFill: "rgba(216, 224, 229, 0.2)",
    border: "#aeb4b9",
    borderWidth: 0.6,
    borderStyle: "solid",
    borderDashArray: [2, 2],
    borderOpacity: 0.55,
    territoryLabels: { textColor: "#d8dde1", hoverTextColor: "#24272a", textSize: 12, show: false, font: "Noto Sans Regular" },
  },
  rendering: { hiddenFillOpacity: 0, minStyleValue: 0 },
  points: { color: "#d8dde1", radius: 3, selectedColor: "#ffffff", strokeColor: "#24272a", strokeWidth: 1.2, hitRadius: 10 },
} satisfies ItalyMapStyles;

/** @deprecated Use neroStyles. */
export const blackStyles = neroStyles;
