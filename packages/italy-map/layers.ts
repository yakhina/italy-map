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


// A style diff can retain sources, while a full style replacement creates new ones.
const sourceInputs = new WeakMap<GeoJSONSource, FeatureCollection | string | undefined>();

function syncSource(
  map: Map,
  id: string,
  input: FeatureCollection | string | undefined,
  build: () => FeatureCollection,
) {
  let source = map.getSource<GeoJSONSource>(id);
  if (!source) {
    map.addSource(id, { type: "geojson", data: build() });
    source = map.getSource<GeoJSONSource>(id);
  } else {
    if (sourceInputs.has(source) && sourceInputs.get(source) === input) return;
    source.setData(build());
  }
  if (source) sourceInputs.set(source, input);
}

type Geography = Partial<Record<TerritoryLevel, FeatureCollection>>;

/** Use immutable collection references to avoid rebuilding unchanged province labels. */
export function syncSelectionSources(map: Map, geography: Geography) {
  for (const id of ["provinces", "comuni"] as const) {
    const data = geography[id];
    if (data) syncSource(map, id, data, () => data);
  }
  syncSource(map, "province-label-points", geography.provinces, () => provinceLabelCollection(geography.provinces));
}

export function updatePointSource(map: Map, points: MapPoint[]) {
  syncSource(map, "points", JSON.stringify(points), () => pointCollection(points));
}

/** Insert missing layers before their nearest existing successor in drawing order. */
export function restoreLayers(map: Map, geography: Geography, points: MapPoint[], styles?: ItalyMapProps["styles"]) {
  for (const id of ["country", "regions"] as const) {
    const data = geography[id];
    if (data && !map.getSource(id)) map.addSource(id, { type: "geojson", data });
  }
  if (!map.getSource("region-label-points")) {
    const features: FeatureCollection["features"] = REGION_LABEL_ANCHORS.map(anchor => ({
      type: "Feature",
      id: `regions:${anchor.id}`,
      properties: { level: "regions", territoryId: anchor.id, label: anchor.name, rotation: anchor.rotation, textScale: anchor.textScale },
      geometry: { type: "Point", coordinates: anchor.coordinates },
    }));
    map.addSource("region-label-points", { type: "geojson", data: { type: "FeatureCollection", features } });
  }
  syncSelectionSources(map, geography);
  updatePointSource(map, points);

  let before: string | undefined;
  for (const layer of createOverlays(resolveStyles(styles)).reverse()) {
    if (!map.getLayer(layer.id)) {
      if (!("source" in layer) || !map.getSource(String(layer.source))) continue;
      map.addLayer(layer, before);
    }
    before = layer.id;
  }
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
