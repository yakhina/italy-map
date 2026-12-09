import type { FeatureCollection } from "geojson";
import type { AllPaintProperties, ExpressionSpecification, GeoJSONSource, LayerSpecification, Map } from "maplibre-gl";
import type { ItalyMapProps, MapPoint, TerritoryLevel } from "./types";
import { pointCollection } from "./points";
import { resolveStyles } from "./styles";
import { REGION_LABEL_ANCHORS } from "./regionLabelAnchors";
import { provinceLabelCollection } from "./provinceLabels";
import { OPAQUE_FILL_OPACITY, REGION_LABEL_FADE_DURATION } from "./constants";

export const territoryLevels = ["country", "regions", "provinces", "comuni"] as const;

function setBorderPattern(
  map: Map,
  layerId: string,
  style: { borderStyle: "solid" | "dashed"; borderDashArray: number[] },
) {
  // MapLibre resets this paint property when passed null; its current TypeScript type omits null.
  const dashArray = style.borderStyle === "dashed"
    ? [...style.borderDashArray]
    : null as unknown as AllPaintProperties["line-dasharray"];
  map.setPaintProperty(layerId, "line-dasharray", dashArray);
}

function createOverlays(style: ReturnType<typeof resolveStyles>): LayerSpecification[] {
  return [
    { id: "country-fill", source: "country", type: "fill" },
    { id: "regions-fill", source: "regions", type: "fill" },
    { id: "provinces-fill", source: "provinces", type: "fill" },
    { id: "comuni-fill", source: "comuni", type: "fill" },
    { id: "country-border", source: "country", type: "line" },
    { id: "comuni-border", source: "comuni", type: "line" },
    { id: "provinces-border", source: "provinces", type: "line" },
    { id: "regions-border", source: "regions", type: "line" },
    {
      id: "regions-labels",
      source: "region-label-points",
      type: "symbol",
      layout: {
        "text-field": ["get", "label"],
        "text-font": [style.regions.territoryLabels.font],
        "text-size": style.regions.territoryLabels.textSizeByZoom ?? style.regions.territoryLabels.textSize,
        "text-rotate": ["get", "rotation"],
        "text-rotation-alignment": "map",
        "text-allow-overlap": false,
      },
      paint: {
        "text-color": style.regions.territoryLabels.textColor,
        "text-opacity": OPAQUE_FILL_OPACITY,
        "text-opacity-transition": { duration: REGION_LABEL_FADE_DURATION },
      },
    },
    {
      id: "provinces-labels",
      source: "province-label-points",
      type: "symbol",
      layout: {
        "text-field": ["get", "label"],
        "text-font": [style.provinces.territoryLabels.font],
        "text-size": style.provinces.territoryLabels.textSizeByZoom ?? style.provinces.territoryLabels.textSize,
        "text-allow-overlap": false,
      },
      paint: { "text-color": style.provinces.territoryLabels.textColor },
    },
    {
      id: "comuni-labels",
      source: "comuni",
      type: "symbol",
      layout: {
        "text-field": ["get", "name"],
        "text-font": [style.comuni.territoryLabels.font],
        "text-size": style.comuni.territoryLabels.textSizeByZoom ?? style.comuni.territoryLabels.textSize,
        "text-allow-overlap": false,
      },
      paint: { "text-color": style.comuni.territoryLabels.textColor },
    },
    {
      id: "points-visible",
      source: "points",
      type: "circle",
      paint: {
        "circle-radius": style.points.radius,
        "circle-color": style.points.color,
        "circle-stroke-color": style.points.strokeColor,
        "circle-stroke-width": style.points.strokeWidth,
      },
    },
    {
      id: "points-hit",
      source: "points",
      type: "circle",
      paint: { "circle-radius": style.points.hitRadius, "circle-opacity": style.rendering.hiddenFillOpacity },
    },
  ];
}


/** Adds missing geography sources and territory, label, and point layers in drawing order. */
export function restoreLayers(
  map: Map,
  geography: Partial<Record<"country" | TerritoryLevel, FeatureCollection>>,
  points: MapPoint[],
  styles?: ItalyMapProps["styles"],
) {
  const style = resolveStyles(styles);
  const overlays = createOverlays(style);
  const territorySources = territoryLevels;
  for (const source of territorySources) {
    const data = geography[source];
    const existing = map.getSource<GeoJSONSource>(source);
    if (data && !existing) map.addSource(source, { type: "geojson", data });
    else if ((source === "provinces" || source === "comuni") && data) existing?.setData(data);
  }
  const regionLabelFeatures: FeatureCollection["features"] = [];
  for (const anchor of REGION_LABEL_ANCHORS) {
    regionLabelFeatures.push({
      type: "Feature",
      id: `regions:${anchor.id}`,
      properties: { level: "regions", territoryId: anchor.id, label: anchor.name, rotation: anchor.rotation, textScale: anchor.textScale },
      geometry: { type: "Point", coordinates: anchor.coordinates },
    });
  }
  const regionLabelData: FeatureCollection = { type: "FeatureCollection", features: regionLabelFeatures };
  const existingRegionLabels = map.getSource<GeoJSONSource>("region-label-points");
  if (!existingRegionLabels) map.addSource("region-label-points", { type: "geojson", data: regionLabelData });
  else existingRegionLabels.setData(regionLabelData);

  const provinceLabelData = provinceLabelCollection(geography.provinces);
  const existingProvinceLabels = map.getSource<GeoJSONSource>("province-label-points");
  if (!existingProvinceLabels) map.addSource("province-label-points", { type: "geojson", data: provinceLabelData });
  else existingProvinceLabels.setData(provinceLabelData);
  if (!map.getSource("points")) {
    map.addSource("points", { type: "geojson", data: pointCollection(points) });
  }

  for (const layer of overlays) {
    if (!("source" in layer) || !map.getSource(String(layer.source)) || map.getLayer(layer.id)) continue;
    map.addLayer(layer);
  }

  // Keep all Italy Map layers above the base style and in a stable order as data loads asynchronously.
  for (const layer of overlays) {
    if (map.getLayer(layer.id)) map.moveLayer(layer.id);
  }
}

/** Refreshes province label anchors after a selection clears stale province geography. */
export function updateProvinceLabelSource(
  map: Map | undefined,
  provinces: FeatureCollection | undefined,
) {
  map?.getSource<GeoJSONSource>("province-label-points")?.setData(provinceLabelCollection(provinces));
}

/** Updates the point GeoJSON source only when its serialized data changes and returns the current signature. */
export function updatePointSource(map: Map, points: MapPoint[], previousData: string): string {
  const data = JSON.stringify(points);
  if (data !== previousData) {
    const source = map.getSource<GeoJSONSource>("points");
    source?.setData(pointCollection(points));
  }
  return data;
}

/** Applies overlay paint settings and reflects controlled selection and transient hover in feature state. */
export function paintLayers(
  map: Map,
  current: ItalyMapProps,
  hoverId: string | null,
  hoverProvinceId: string | null = null,
  hoverComuneId: string | null = null,
) {
  const style = resolveStyles(current.styles);
  const selectedProvinceId = current.selectedTerritories
    ?.find(item => item.level === "provinces")?.id ?? null;
  if (map.getLayer("map-background")) {
    map.setPaintProperty("map-background", "background-color", style.background.color);
    map.setPaintProperty("map-background", "background-opacity", style.background.opacity);
  }
  if (map.getLayer("points-visible")) {
    map.setPaintProperty("points-visible", "circle-color", [
      "case", ["==", ["get", "id"], current.selectedPointId ?? ""],
      style.points.selectedColor, style.points.color,
    ]);
    map.setPaintProperty("points-visible", "circle-radius", Math.max(style.rendering.minStyleValue, style.points.radius));
    map.setPaintProperty("points-visible", "circle-stroke-color", style.points.strokeColor);
    map.setPaintProperty("points-visible", "circle-stroke-width", Math.max(style.rendering.minStyleValue, style.points.strokeWidth));
  }
  if (map.getLayer("points-hit")) {
    map.setPaintProperty("points-hit", "circle-radius", Math.max(style.points.hitRadius, style.points.radius));
  }
  const hasRegionSelection = current.selectedRegionId != null
    || current.selectedTerritories?.some(item => item.level === "regions") === true;
  const hasProvinceOrComuneSelection = current.selectedTerritories?.some(
    item => item.level === "provinces" || item.level === "comuni",
  ) === true;

  if (map.getLayer("regions-labels")) {
    map.setLayoutProperty(
      "regions-labels",
      "visibility",
      style.regions.territoryLabels.show
        && style.showTerritoryNames
        && !hasRegionSelection
        && !hasProvinceOrComuneSelection ? "visible" : "none",
    );
    map.setPaintProperty("regions-labels", "text-color", [
      "case",
      ["==", ["get", "territoryId"], hoverId ?? ""],
      style.regions.territoryLabels.hoverTextColor,
      style.regions.territoryLabels.textColor,
    ]);
    map.setLayoutProperty("regions-labels", "text-font", [style.regions.territoryLabels.font]);
  }

  if (map.getLayer("country-fill")) {
    map.setPaintProperty("country-fill", "fill-color", style.country.fill);
    map.setPaintProperty("country-fill", "fill-opacity", style.country.fillOpacity);
    map.setPaintProperty("country-border", "line-color", style.country.border);
    map.setPaintProperty("country-border", "line-opacity", style.country.borderOpacity);
    map.setPaintProperty("country-border", "line-width", Math.max(style.rendering.minStyleValue, style.country.borderWidth));
    setBorderPattern(map, "country-border", style.country);
  }

  if (map.getLayer("regions-fill")) {
    const selectedRegionIds = [
      ...(current.selectedRegionId ? [current.selectedRegionId] : []),
      ...(current.selectedTerritories
        ?.filter(item => item.level === "regions")
        .map(item => item.id) ?? []),
    ];
    const selected: ExpressionSpecification = ["in", ["get", "territoryId"], ["literal", selectedRegionIds]];
    const hovered: ExpressionSpecification = ["==", ["get", "territoryId"], hoverId ?? ""];
    map.setPaintProperty("regions-fill", "fill-color", [
      "case",
      ["any", selected, hovered],
      style.regions.selectedFill,
      style.regions.fill,
    ]);
    map.setPaintProperty("regions-fill", "fill-opacity", style.regions.fillOpacity);
    map.setPaintProperty("regions-border", "line-color", style.regions.border);
    map.setPaintProperty("regions-border", "line-opacity", style.regions.borderOpacity);
    map.setPaintProperty("regions-border", "line-width", Math.max(style.rendering.minStyleValue, style.regions.borderWidth));
    setBorderPattern(map, "regions-border", style.regions);
  }
  if (map.getLayer("provinces-fill")) {
    const selectedIds = current.selectedTerritories
      ?.filter(item => item.level === "provinces")
      .map(item => item.id) ?? [];
    const selected: ExpressionSpecification = ["in", ["get", "territoryId"], ["literal", selectedIds]];
    const hovered: ExpressionSpecification = ["==", ["get", "territoryId"], hoverProvinceId ?? ""];
    map.setPaintProperty("provinces-fill", "fill-color", ["case", ["any", selected, hovered], style.provinces.selectedFill, style.provinces.fill]);
    map.setPaintProperty("provinces-fill", "fill-opacity", style.provinces.fillOpacity);
  }
  if (map.getLayer("provinces-labels")) {
    map.setLayoutProperty(
      "provinces-labels",
      "visibility",
      style.provinces.territoryLabels.show && style.showTerritoryNames ? "visible" : "none",
    );
    map.setPaintProperty("provinces-labels", "text-color", [
      "case",
      ["==", ["get", "territoryId"], hoverProvinceId ?? ""],
      style.provinces.territoryLabels.hoverTextColor,
      style.provinces.territoryLabels.textColor,
    ]);
    map.setLayoutProperty("provinces-labels", "text-font", [style.provinces.territoryLabels.font]);
    map.setLayoutProperty("provinces-labels", "text-size", style.provinces.territoryLabels.textSizeByZoom ?? style.provinces.territoryLabels.textSize);
    map.setLayoutProperty("provinces-labels", "text-field", [
      "case",
      ["==", ["get", "territoryId"], selectedProvinceId ?? ""],
      "",
      ["get", "label"],
    ]);
  }
  if (map.getLayer("comuni-labels")) {
    map.setLayoutProperty(
      "comuni-labels",
      "visibility",
      selectedProvinceId && style.showTerritoryNames && style.comuni.territoryLabels.show ? "visible" : "none",
    );
    map.setLayoutProperty("comuni-labels", "text-font", [style.comuni.territoryLabels.font]);
    map.setLayoutProperty("comuni-labels", "text-size", style.comuni.territoryLabels.textSizeByZoom ?? style.comuni.territoryLabels.textSize);
    map.setPaintProperty("comuni-labels", "text-color", [
      "case",
      ["==", ["get", "territoryId"], hoverComuneId ?? ""],
      style.comuni.territoryLabels.hoverTextColor,
      style.comuni.territoryLabels.textColor,
    ]);
  }
  if (map.getLayer("comuni-fill")) {
    const selectedIds = current.selectedTerritories
      ?.filter(item => item.level === "comuni")
      .map(item => item.id) ?? [];
    const selected: ExpressionSpecification = ["in", ["get", "territoryId"], ["literal", selectedIds]];
    const hovered: ExpressionSpecification = ["==", ["get", "territoryId"], hoverComuneId ?? ""];
    map.setPaintProperty("comuni-fill", "fill-color", ["case", ["any", selected, hovered], style.comuni.selectedFill, style.comuni.fill]);
    map.setPaintProperty("comuni-fill", "fill-opacity", style.comuni.fillOpacity);
  }
  if (map.getLayer("provinces-border")) {
    map.setPaintProperty("provinces-border", "line-color", style.provinces.border);
    map.setPaintProperty("provinces-border", "line-opacity", style.provinces.borderOpacity);
    map.setPaintProperty("provinces-border", "line-width", Math.max(style.rendering.minStyleValue, style.provinces.borderWidth));
    setBorderPattern(map, "provinces-border", style.provinces);
  }
  if (map.getLayer("comuni-border")) {
    map.setPaintProperty("comuni-border", "line-color", style.comuni.border);
    map.setPaintProperty("comuni-border", "line-opacity", style.comuni.borderOpacity);
    map.setPaintProperty("comuni-border", "line-width", Math.max(style.rendering.minStyleValue, style.comuni.borderWidth));
    setBorderPattern(map, "comuni-border", style.comuni);
  }
}
