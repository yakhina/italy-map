import { AttributionControl, LngLat, LogoControl, Map, setWorkerUrl, type StyleSpecification, type MapMouseEvent, type ErrorEvent, type ExpressionSpecification, type PaddingOptions } from "maplibre-gl";
import { latinBasemapLabels } from "./basemapLabels";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import countryUrl from "./assets/italy-country.geojson?url";
import regionsUrl from "./assets/limits_IT_regions.geojson?url";
import type { Feature, FeatureCollection } from "geojson";
import { geometryBounds, loadGeography, normalizeTerritories } from "./geography";
import { paintLayers, restoreLayers, updatePointSource, syncSelectionSources } from "./layers";
import { cameraChanged, hasSelectionChanged, pointsChanged, styleChanges } from "./mapChanges";
import { validPoints } from "./points";
import { navigationTarget, territoryNavigation, toggleTerritory } from "./selection";
import { territoryMapStyle, resolveStyles } from "./styles";
import type { ItalyMapProps, Territory, TerritoryLevel } from "./types";
import {
  COMPACT_ATTRIBUTION_CONTROL,
  COMMUNE_VIEW_ZOOM,
  COMMUNE_VIEW_ZOOM_BASEMAP,
  COUNTRY_BOUNDS_FIT_DURATION,
  COUNTRY_BOUNDS_PADDING_ANIMATION_DURATION,
  MAP_NAVIGATION_DURATION,
  NO_ANIMATION_DURATION,
  OPAQUE_FILL_OPACITY,
  POINT_SELECTION_MIN_ZOOM,
  POINT_SELECTION_MIN_ZOOM_BASEMAP,
  PROVINCE_SELECTION_ZOOM,
  REGION_LABEL_ZOOM_PRECISION,
  REGION_SELECTION_ZOOM,
  COUNTRY_BOUNDS_PADDING,
  COUNTRY_RESIZE_DEBOUNCE_DURATION,
  SHOW_MAPLIBRE_LOGO,
  TRANSPARENT_OPACITY,
} from "./constants";
import { loadCommunesForProvince } from "./regionalCommunes";
import { loadRegionalProvinces } from "./regionalProvinces";

const MAPLIBRE_ATTRIBUTION = '<a href="https://maplibre.org/" target="_blank">MapLibre</a>';
const OSM_ATTRIBUTION = '<a href="https://www.openstreetmap.org/copyright" target="_blank">© OpenStreetMap</a>';

const BASEMAP_COVER = "italy-map-basemap-cover";
const BASEMAP_FADE_MS = 200;

function protomapsStyleUrl(props: ItalyMapProps | undefined): string | null {
  const styles = resolveStyles(props?.styles);
  const flavor = styles.basemap;
  const apiKey = styles.protomapsApiKey?.trim();
  if (flavor === "none" || !apiKey) return null;
  return `https://api.protomaps.com/styles/v5/${flavor}/${styles.language}.json?key=${encodeURIComponent(apiKey)}`;
}

function paddingValues(padding: number | PaddingOptions): [number, number, number, number] {
  if (typeof padding === "number") return [padding, padding, padding, padding];
  return [padding.top ?? 0, padding.right ?? 0, padding.bottom ?? 0, padding.left ?? 0];
}

function samePadding(first: number | PaddingOptions, second: number | PaddingOptions): boolean {
  const firstValues = paddingValues(first);
  const secondValues = paddingValues(second);
  return firstValues.every((value, index) => value === secondValues[index]);
}

function territoryFromFeature(level: TerritoryLevel, feature: Feature): Territory {
  const properties = feature.properties ?? {};
  const id = String(properties.territoryId ?? feature.id ?? "");
  const labelProperty = level === "regions"
    ? properties.reg_name ?? properties.shapeName ?? properties.name
    : level === "provinces"
      ? properties.prov_name ?? properties.shapeName ?? properties.name
      : level === "comuni"
        ? properties.name ?? properties.shapeName
        : properties.shapeName ?? properties.name;
  const label = String(labelProperty ?? id);
  const code = level === "regions"
    ? properties.reg_istat_code
    : level === "provinces"
      ? properties.prov_istat_code
      : level === "comuni"
        ? properties.com_istat_code
        : undefined;

  return { level, id, label, ...(code === undefined || code === null ? {} : { code: String(code) }) };
}

function territoryOptions(level: TerritoryLevel, collection: FeatureCollection): Territory[] {
  return collection.features.map(feature => territoryFromFeature(level, feature));
}

/** Starts geography loading. Returns a controller for applying props and disposing the map. */
export function mountMap(container: HTMLElement, setError: (error: string | null) => void) {
  const abort = new AbortController();
  let map: Map | undefined;
  let incomingProps: ItalyMapProps | undefined;
  let props: ItalyMapProps | undefined;
  let previousStyles: ReturnType<typeof resolveStyles> | undefined;
  let previousPoints: NonNullable<ItalyMapProps["points"]> = [];
  let appliedInteractive: boolean | undefined;
  let internalSelectedRegionId: string | null = null;
  let internalSelectedTerritories: Territory[] = [];
  const geography: Partial<Record<TerritoryLevel, FeatureCollection>> = {};
  const geographyErrors = new globalThis.Map<string, string>();
  let mapError: string | null = null;
  let configurationError: string | null = null;
  let styleReady = false;
  let loadingBasemap = false;
  let attributionControl: AttributionControl | null = null;
  let attributionControlSignature: string | null = null;
  let logoControl: LogoControl | null = null;
  let logoVisible: boolean | null = null;
  let hover: string | null = null;
  let hoverProvince: string | null = null;
  let hoverComune: string | null = null;
  let lastNavigation = "";
  let selectingPoint = false;
  let countryFitRequestedByClick = false;
  let lastVisiblePointIdsSignature: string | null = null;
  let countryBounds: [number, number, number, number] | undefined;
  let regionLabelsFadePending = false;
  let resizeFitTimer: number | undefined;
  let previousContainerSize: [number, number] | undefined;
  let lastLabelTextSizes: Record<string, string> = {};
  const emptyFeatureCollection: FeatureCollection = { type: "FeatureCollection", features: [] };

  /** Reports point IDs whose projected coordinates fall inside the map viewport. */
  function reportVisiblePointIds() {
    if (!map || !props || !styleReady) return;
    const callback = props.onVisiblePointsChange;
    if (!callback) {
      lastVisiblePointIdsSignature = null;
      return;
    }

    const { clientWidth, clientHeight } = map.getContainer();
    if (clientWidth <= 0 || clientHeight <= 0) return;

    const visiblePointIds = validPoints(props.points)
      .filter(point => {
        const screenPoint = map?.project(point.coordinates);
        return screenPoint !== undefined
          && screenPoint.x >= 0
          && screenPoint.x < clientWidth
          && screenPoint.y >= 0
          && screenPoint.y < clientHeight;
      })
      .map(point => point.id)
      .sort();
    const signature = JSON.stringify(visiblePointIds);
    if (signature === lastVisiblePointIdsSignature) return;

    lastVisiblePointIdsSignature = signature;
    callback(visiblePointIds);
  }

  function territoryWithMetadata(territory: Territory): Territory {
    const feature = geography[territory.level]?.features.find(item =>
      String(item.properties?.territoryId ?? item.id ?? "") === territory.id,
    );
    return feature ? { ...territory, ...territoryFromFeature(territory.level, feature) } : territory;
  }

  /** Replaces camera zoom operators with a fixed zoom while preserving style and feature expressions. */
  function textSizeExpressionAtZoom(expression: ExpressionSpecification, zoom: number): ExpressionSpecification {
    function replaceZoom(value: unknown): unknown {
      if (!Array.isArray(value)) return value;
      if (value.length === 1 && value[0] === "zoom") return zoom;
      return value.map(replaceZoom);
    }
    return replaceZoom(expression) as ExpressionSpecification;
  }

  /** Applies the configured text-size expression at the current camera zoom, rounded to configured precision. */
  function updateLabelTextSizes(zoom = map?.getZoom()) {
    if (!map || !props || !styleReady || zoom === undefined) return;
    const resolvedZoom = Math.round(zoom * REGION_LABEL_ZOOM_PRECISION) / REGION_LABEL_ZOOM_PRECISION;
    const styles = resolveStyles(props.styles);
    for (const level of ["regions", "provinces"] as const) {
      const layerId = `${level}-labels`;
      const expression = styles[level].territoryLabels.textSizeByZoom;
      if (!expression || !map.getLayer(layerId)) continue;
      const textSize = textSizeExpressionAtZoom(expression, resolvedZoom);
      const signature = JSON.stringify(textSize);
      if (signature === lastLabelTextSizes[level]) continue;
      map.setLayoutProperty(layerId, "text-size", textSize);
      lastLabelTextSizes[level] = signature;
    }
  }

  /** Recalculates label size after camera movement and fades labels back in when the camera settles. */
  function onMoveEnd() {
    updateLabelTextSizes();
    reportVisiblePointIds();
    if (!regionLabelsFadePending || !map?.getLayer("regions-labels")) return;
    regionLabelsFadePending = false;
    map.setPaintProperty("regions-labels", "text-opacity", OPAQUE_FILL_OPACITY);
  }

  /** Rechecks visible points when the map viewport dimensions change. */
  function onMapResize() {
    reportVisiblePointIds();
  }

  /** Fades region labels before zooming so their size can be recalculated without a visible jump. */
  function onZoomStart() {
    if (!map?.getLayer("regions-labels")) return;
    regionLabelsFadePending = true;
    map.setPaintProperty("regions-labels", "text-opacity", TRANSPARENT_OPACITY);
  }

  function countryBoundsPadding(current = props) {
    return current?.countryBoundsPadding ?? COUNTRY_BOUNDS_PADDING;
  }

  function hasSelection(current: ItalyMapProps | undefined) {
    return Boolean(current?.selectedRegionId
      || current?.selectedTerritories?.length
      || current?.selectedPointId);
  }

  /** Fits the country in the viewport and updates labels after the camera animation ends. */
  function fitCountry(duration = COUNTRY_BOUNDS_FIT_DURATION, { force = false, resize = true } = {}) {
    if (!map || !props || !countryBounds) return;
    if (hasSelection(props)) return;

    if (resize) map.resize();
    const padding = countryBoundsPadding();
    const camera = map.cameraForBounds(countryBounds, { padding, absolutePadding: true });
    if (!camera || typeof camera.zoom !== "number" || !camera.center) return;
    const targetZoom = Math.round(camera.zoom * REGION_LABEL_ZOOM_PRECISION) / REGION_LABEL_ZOOM_PRECISION;
    const currentZoom = Math.round(map.getZoom() * REGION_LABEL_ZOOM_PRECISION) / REGION_LABEL_ZOOM_PRECISION;
    const targetCenter = LngLat.convert(camera.center);
    const centerChanged = map.getCenter().distanceTo(targetCenter) > 0.01;
    if (targetZoom === currentZoom && !centerChanged && !force) {
      updateLabelTextSizes(targetZoom);
      return;
    }

    const canFadeLabels = targetZoom !== currentZoom && styleReady && Boolean(map.getLayer("regions-labels"));
    if (canFadeLabels) {
      regionLabelsFadePending = true;
      map.setPaintProperty("regions-labels", "text-opacity", TRANSPARENT_OPACITY);
    }
    map.fitBounds(countryBounds, {
      padding,
      absolutePadding: true,
      duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? NO_ANIMATION_DURATION : duration,
    });
    if (!canFadeLabels) regionLabelsFadePending = false;
  }

  /** Returns the province currently selected through the generic territory selection API. */
  function selectedProvinceId(current = props) {
    return current?.selectedTerritories?.find(territory => territory.level === "provinces")?.id ?? null;
  }

  /** Applies a map selection internally when region selection is enabled. */
  function commitInternalSelection(regionId: string | null, territories: readonly Territory[]) {
    if (!incomingProps || incomingProps.regionSelection !== true) return;
    internalSelectedRegionId = regionId;
    internalSelectedTerritories = [...territories];
    update(incomingProps);
  }

  /** Applies a programmatic selection through the library's explicit selection API. */
  function selectTerritory(territory: Territory | null) {
    if (!incomingProps || incomingProps.regionSelection !== true) {
      throw new Error("Programmatic territory selection requires regionSelection=true.");
    }

    if (!territory) {
      commitInternalSelection(null, []);
      props?.onRegionSelect?.(null);
      return;
    }

    if (territory.level === "regions") {
      commitInternalSelection(territory.id, []);
      props?.onRegionSelect?.(territory.id);
      return;
    }

    if (territory.level === "provinces") {
      if (!internalSelectedRegionId) {
        throw new Error("Select a region before selecting one of its provinces.");
      }
      const selection = [territory];
      commitInternalSelection(internalSelectedRegionId, selection);
      props?.onTerritoriesChange?.(selection, territory);
      return;
    }

    if (territory.level === "comuni") {
      if (!internalSelectedRegionId || !selectedProvinceId()) {
        throw new Error("Select a region and province before selecting one of its comuni.");
      }
      const selection = [
        ...internalSelectedTerritories.filter(item => item.level !== "comuni"),
        territory,
      ];
      commitInternalSelection(internalSelectedRegionId, selection);
      props?.onTerritoriesChange?.(selection, territory);
      return;
    }

    throw new RangeError("Country selection is not supported.");
  }

  /** Reports current failures without clearing them on unrelated prop updates. */
  function reportErrors() {
    const errors = [mapError, configurationError, ...geographyErrors.values()].filter(Boolean);
    setError(errors.length ? errors.join(" ") : null);
  }

  /** Applies externally configured attribution and logo controls without hiding required source credits. */
  function syncMapControls(current: ItalyMapProps | undefined = props) {
    if (!map || !current) return;

    const currentStyles = resolveStyles(current.styles);
    const compact = currentStyles.attributionCompact ?? COMPACT_ATTRIBUTION_CONTROL;
    const customAttributions = [MAPLIBRE_ATTRIBUTION];
    const basemapEnabled = currentStyles.basemap !== "none";
    if (basemapEnabled) {
      const styleSources = styleReady ? map.getStyle()?.sources ?? {} : {};
      const sourceAttributions = Object.values(styleSources).flatMap(source =>
        "attribution" in source && typeof source.attribution === "string" ? [source.attribution] : [],
      );
      const hasOsmLicenseLink = sourceAttributions.some(attribution =>
        /openstreetmap/i.test(attribution)
        && /(?:openstreetmap\.org|osm\.org)\/copyright|opendatacommons\.org\/licenses\/odbl/i.test(attribution),
      );
      if (!styleReady || !hasOsmLicenseLink) customAttributions.push(OSM_ATTRIBUTION);
    }

    const attributionSignature = JSON.stringify([compact, customAttributions]);
    if (attributionSignature !== attributionControlSignature) {
      if (attributionControl) map.removeControl(attributionControl);
      attributionControl = new AttributionControl({ compact, customAttribution: customAttributions });
      map.addControl(attributionControl);
      attributionControlSignature = attributionSignature;
    }

    const shouldShowLogo = currentStyles.maplibreLogo ?? SHOW_MAPLIBRE_LOGO;
    if (shouldShowLogo !== logoVisible) {
      if (logoControl) map.removeControl(logoControl);
      logoControl = shouldShowLogo ? new LogoControl() : null;
      if (logoControl) map.addControl(logoControl);
      logoVisible = shouldShowLogo;
    }
  }

  /** Moves the camera to the selected point or region, deduplicating targets and respecting reduced motion and autoNavigate. */
  function navigate(regionId: string | null | undefined, pointId: string | null | undefined) {
    if (!map || !props || props.autoNavigate === false) {
      lastNavigation = "";
      return;
    }

    const selectedCommunes = props.selectedTerritories?.filter(territory => territory.level === "comuni") ?? [];
    const selectedProvinces = props.selectedTerritories?.filter(territory => territory.level === "provinces") ?? [];
    const cameraTerritories = selectedCommunes.length ? selectedCommunes : selectedProvinces;
    const selection = cameraTerritories?.length
      ? territoryNavigation(cameraTerritories, geography)
      : null;
    const target = navigationTarget(geography.regions?.features ?? [], validPoints(props.points), regionId, pointId);
    const pointTarget = target?.kind === "point" ? target : null;
    const geometry = selection?.geometry ?? (target?.kind === "region" ? target.region.geometry : null);
    const hasBasemap = resolveStyles(props.styles).basemap !== "none";
    const zoomSetting = selectedCommunes.length
      ? props.communeViewZoom
      : selectedProvinces.length
        ? props.provinceSelectionZoom
        : props.regionSelectionZoom;
    const defaultZoom = selectedCommunes.length
      ? (hasBasemap ? COMMUNE_VIEW_ZOOM_BASEMAP : COMMUNE_VIEW_ZOOM)
      : selectedProvinces.length
        ? PROVINCE_SELECTION_ZOOM
        : REGION_SELECTION_ZOOM;
    const selectionZoom = zoomSetting === undefined || zoomSetting === "default" ? defaultZoom : zoomSetting;
    if (selectionZoom === "fitBounds" && cameraTerritories.length && !selection && !pointTarget) return;
    const targetKey = pointTarget ? pointTarget.key : selection ? `territories:${selection.key}` : target?.key;
    const key = !targetKey || pointTarget
      ? targetKey
      : `${targetKey}:zoom:${selectionZoom}${selectionZoom === "fitBounds" ? `:${paddingValues(countryBoundsPadding()).join(",")}` : ""}`;
    if (!key) {
      lastNavigation = "";
      return;
    }
    if (key === lastNavigation) return;
    lastNavigation = key;

    const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? NO_ANIMATION_DURATION
      : MAP_NAVIGATION_DURATION;
    if (pointTarget) {
      const minimumZoom = props.pointSelectionMinZoom
        ?? (hasBasemap ? POINT_SELECTION_MIN_ZOOM_BASEMAP : POINT_SELECTION_MIN_ZOOM);
      map.flyTo({ center: pointTarget.point.coordinates, zoom: Math.max(map.getZoom(), minimumZoom), duration });
      return;
    }

    const bounds = geometry && geometryBounds(geometry);
    if (bounds) {
      if (selectionZoom === "fitBounds") {
        map.fitBounds(bounds, { padding: countryBoundsPadding(), absolutePadding: true, duration });
        return;
      }
      const center: [number, number] = [
        (bounds[0][0] + bounds[1][0]) / 2,
        (bounds[0][1] + bounds[1][1]) / 2,
      ];
      map.flyTo({
        center,
        zoom: selectionZoom,
        duration,
      });
    }
  }

  /** Interaction handlers belong to the map and survive style replacement. */
  function syncInteraction() {
    if (!map || !styleReady || !props) return;
    const enabled = props.interactive !== false;
    if (enabled === appliedInteractive) return;
    appliedInteractive = enabled;

    const handlers = [
      map.dragPan, map.scrollZoom, map.boxZoom, map.dragRotate, map.keyboard,
      map.doubleClickZoom, map.touchZoomRotate, map.touchPitch,
    ];
    for (const handler of handlers) {
      if (!enabled) handler.disable();
      else handler.enable();
    }
  }

  function paintOverlays() {
    if (!map || !styleReady || !props) return;
    paintLayers(map, props, hover, hoverProvince, hoverComune);
  }

  function syncOverlays() {
    if (!map || !styleReady || !props) return;
    paintOverlays();
    updateLabelTextSizes();
    navigate(props.selectedRegionId, null);
  }

  /** Restores sources and layers when geography and style are ready. */
  function restore() {
    if (!map || !styleReady || !props) return;
    restoreLayers(map, geography, validPoints(props.points), props.styles);
    syncOverlays();
  }

  let readyBasemap: StyleSpecification | undefined;
  let initialStyleRequest: AbortController | undefined;
  let initialStyle: Promise<StyleSpecification | undefined> | undefined;

  // Fetch alongside the two GeoJSON requests, independently of MapLibre startup.
  function preloadBasemap(url: string | null) {
    initialStyleRequest?.abort();
    initialStyleRequest = undefined;
    readyBasemap = undefined;
    initialStyle = undefined;
    if (!url) return;
    const request = new AbortController();
    initialStyleRequest = request;
    initialStyle = fetch(url, { signal: request.signal })
      .then(async response => {
        if (!response.ok) throw new Error("Unable to load basemap style");
        const style: StyleSpecification = await response.json();
        if (style?.version !== 8 || !Array.isArray(style.layers) || !style.sources) {
          throw new Error("Invalid basemap style");
        }
        if (!request.signal.aborted && !map) readyBasemap = style;
        return style;
      })
      .catch(() => undefined);
  }

  /** A slow basemap must not delay the first administrative frame. */
  async function onTerritoryRender() {
    if (!map || !styleReady || !map.getSource("country") || !map.isSourceLoaded("country")) return;
    map.off("render", onTerritoryRender);
    const request = initialStyleRequest;
    const style = await initialStyle;
    if (!request || request.signal.aborted) return;
    initialStyle = undefined;
    initialStyleRequest = undefined;
    if (!style) {
      mapError = "Unable to load the Protomaps basemap.";
      reportErrors();
      return;
    }
    loadingBasemap = true;
    map.setStyle(style, {
      diff: true,
      transformStyle(previous, basemap) {
        const next = latinBasemapLabels(basemap, resolveStyles(props?.styles).language);
        if (!previous) return next;
        return {
          ...next,
          sources: { ...next.sources, ...previous.sources },
          layers: [...next.layers, ...previous.layers.filter(layer => layer.id !== "map-background")],
        };
      },
    });
  }

  function revealBasemap() {
    if (!map) return;
    map.off("idle", revealBasemap);
    if (!map.getLayer(BASEMAP_COVER)) return;
    map.setPaintProperty(BASEMAP_COVER, "background-opacity", 0);
    map.on("idle", removeBasemapCover);
  }

  function removeBasemapCover() {
    if (!map) return;
    map.off("idle", removeBasemapCover);
    if (map.getLayer(BASEMAP_COVER)) map.removeLayer(BASEMAP_COVER);
  }

  function cancelBasemapFade() {
    map?.off("idle", revealBasemap);
    map?.off("idle", removeBasemapCover);
  }

  /** Restores overlays after a style load and reapplies the latest props. */
  function onStyleLoad() {
    styleReady = true;
    if (loadingBasemap && map) {
      loadingBasemap = false;
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        // A style diff retains the overlays. A full rebuild inserts them above the cover.
        map.addLayer({
          id: BASEMAP_COVER,
          type: "background",
          paint: {
            "background-color": resolveStyles(props?.styles).background.color,
            "background-opacity": 1,
            "background-opacity-transition": { duration: BASEMAP_FADE_MS, delay: 0 },
          },
        }, map.getLayer("country-fill") ? "country-fill" : undefined);
        map.on("idle", revealBasemap);
      }
    }
    lastLabelTextSizes = {};
    if (!map || !props) return;
    // A replacement style can lose every source and layer even with identical props.
    syncMapControls();
    syncInteraction();
    restore();
    reportVisiblePointIds();
  }

  /** Surfaces resource failures without discarding loaded layers. */
  function onMapError(_event: ErrorEvent) {
    mapError = "MapLibre could not load a map resource.";
    reportErrors();
  }

  /** Dispatches a point or region selection from rendered hits, giving points priority over regions. */
  function onClick(event: MapMouseEvent) {
    if (!map || !props) return;
    if (map.getLayer("points-hit")) {
      const [point] = map.queryRenderedFeatures(event.point, { layers: ["points-hit"] });
      if (point) {
        const id = String(point.properties.id);
        if (props.regionSelection === true && (props.selectedRegionId || props.selectedTerritories?.length)) {
          selectingPoint = true;
          try {
            commitInternalSelection(null, []);
          } finally {
            selectingPoint = false;
          }
          props.onRegionSelect?.(null);
        }
        navigate(null, id);
        props.onPointSelect?.(id);
        return;
      }
    }
    if (props.regionSelection === false) return;
    if (selectedProvinceId() && map.getLayer("comuni-fill")) {
      const [comune] = map.queryRenderedFeatures(event.point, { layers: ["comuni-fill"] });
      const comuneId = comune?.properties.territoryId;
      if (typeof comuneId === "string" && comuneId) {
        const territory = territoryWithMetadata({ id: comuneId, level: "comuni" });
        const current = props.selectedTerritories ?? [];
        const isSelected = current.some(item => item.level === territory.level && item.id === territory.id);
        const selection = (isSelected
          ? current.filter(item => item.level !== "provinces" && item.level !== "comuni")
          : toggleTerritory(current, territory)).map(territoryWithMetadata);
        commitInternalSelection(props.selectedRegionId ?? null, selection);
        props.onTerritoriesChange?.(selection, territory);
        return;
      }
    }
    if (props.selectedRegionId && map.getLayer("provinces-fill")) {
      const [province] = map.queryRenderedFeatures(event.point, { layers: ["provinces-fill"] });
      const provinceId = province?.properties.territoryId;
      if (typeof provinceId === "string" && provinceId) {
        const territory = territoryWithMetadata({ id: provinceId, level: "provinces" });
        const isSelected = props.selectedTerritories?.some(item => item.level === territory.level && item.id === territory.id);
        const selection = isSelected
          ? (props.selectedTerritories ?? []).filter(item => item.level !== "provinces" && item.level !== "comuni")
          : [
              ...(props.selectedTerritories ?? []).filter(item => item.level !== "provinces" && item.level !== "comuni"),
              territory,
            ];
        commitInternalSelection(props.selectedRegionId ?? null, selection);
        props.onTerritoriesChange?.(selection, territory);
        return;
      }
    }
    if (!map.getLayer("regions-fill")) return;
    const [region] = map.queryRenderedFeatures(event.point, { layers: ["regions-fill"] });
    const id = region?.properties.territoryId;
    if (typeof id === "string" && id) {
      commitInternalSelection(id, []);
      props.onRegionSelect?.(id);
    } else if (props.selectedRegionId || props.selectedTerritories?.length) {
      if (props.regionSelection !== true && props.autoNavigate !== false && !props.selectedPointId
        && countryBounds && !countryFitRequestedByClick) {
        countryFitRequestedByClick = true;
        const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? NO_ANIMATION_DURATION
          : MAP_NAVIGATION_DURATION;
        map.fitBounds(countryBounds, {
          padding: countryBoundsPadding(),
          absolutePadding: true,
          duration,
        });
      }
      commitInternalSelection(null, []);
      props.onRegionSelect?.(null);
    }
  }

  /** Updates the pointer cursor and synchronizes feature state when the hovered region changes. */
  function onMouseMove(event: MapMouseEvent) {
    if (!map || !props) return;
    const regionSelectionEnabled = props.regionSelection !== false;
    const [point] = map.getLayer("points-hit")
      ? map.queryRenderedFeatures(event.point, { layers: ["points-hit"] })
      : [];
    if (!map.getLayer("regions-fill")) return;
    const [comune] = regionSelectionEnabled && selectedProvinceId() && map.getLayer("comuni-fill")
      ? map.queryRenderedFeatures(event.point, { layers: ["comuni-fill"] })
      : [];
    const nextComune = typeof comune?.properties.territoryId === "string"
      ? comune.properties.territoryId
      : null;
    const [province] = regionSelectionEnabled && props.selectedRegionId && map.getLayer("provinces-fill")
      && !nextComune
      ? map.queryRenderedFeatures(event.point, { layers: ["provinces-fill"] })
      : [];
    const nextProvince = typeof province?.properties.territoryId === "string"
      ? province.properties.territoryId
      : null;
    const [region] = !regionSelectionEnabled || nextProvince || nextComune
      ? []
      : map.queryRenderedFeatures(event.point, { layers: ["regions-fill"] });
    const nextRegion = typeof region?.properties.territoryId === "string" ? region.properties.territoryId : null;
    map.getCanvas().style.cursor = point || nextComune || nextProvince || nextRegion ? "pointer" : "";
    if (nextRegion !== hover || nextProvince !== hoverProvince || nextComune !== hoverComune) {
      hover = nextRegion;
      hoverProvince = nextProvince;
      hoverComune = nextComune;
      paintOverlays();
    }
  }

  /** Clears the transient region hover when the pointer leaves the canvas. */
  function leave() {
    if (map) map.getCanvas().style.cursor = "";
    hover = null;
    hoverProvince = null;
    hoverComune = null;
    paintOverlays();
  }

  /** Applies controlled or internal selections and styles, creating the map once country bounds are ready. */
  function update(next: ItalyMapProps) {
    incomingProps = next;
    const clearingHover = next.regionSelection === false && !!(hover || hoverProvince || hoverComune);
    if (next.regionSelection === false) {
      internalSelectedRegionId = null;
      internalSelectedTerritories = [];
      hover = null;
      hoverProvince = null;
      hoverComune = null;
    }
    const effectiveNext: ItalyMapProps = next.regionSelection === false
      ? { ...next, selectedRegionId: null, selectedTerritories: [] }
      : next.regionSelection === true
        ? {
            ...next,
            selectedRegionId: internalSelectedRegionId,
            selectedTerritories: internalSelectedTerritories,
          }
        : next;
    const previousPadding = countryBoundsPadding(props);
    const nextPadding = countryBoundsPadding(effectiveNext);
    const countryPaddingChanged = props !== undefined && !samePadding(previousPadding, nextPadding);
    const mapAlreadyInitialized = map !== undefined;
    const selectionCleared = hasSelection(props) && !hasSelection(effectiveNext);
    const selectedRegionChanged = props?.selectedRegionId !== effectiveNext.selectedRegionId;
    const selectedProvinceChanged = selectedProvinceId() !== selectedProvinceId(effectiveNext);
    const selectionChanged = hasSelectionChanged(props, effectiveNext);
    const requestedStyles = resolveStyles(effectiveNext.styles);
    const changes = styleChanges(previousStyles, requestedStyles);
    const basemapChanged = changes.basemap;
    const shouldNavigate = selectionChanged || countryPaddingChanged || cameraChanged(props, effectiveNext);
    const visibilityChanged = Boolean(props?.onVisiblePointsChange) !== Boolean(effectiveNext.onVisiblePointsChange);
    if (changes.paint || changes.controls) {
      // Snapshot mutable dash arrays and label expressions without retaining caller objects.
      previousStyles = structuredClone(requestedStyles);
    }
    const requestedBasemap = requestedStyles.basemap;
    configurationError = requestedBasemap !== "none" && !requestedStyles.protomapsApiKey?.trim()
      ? "A Protomaps API key is required when a Protomaps basemap is enabled."
      : null;
    if (!map && (!props || basemapChanged)) preloadBasemap(protomapsStyleUrl(effectiveNext));
    // Always retain fresh callbacks, even when no MapLibre work is needed.
    props = effectiveNext;
    const dataChanged = pointsChanged(previousPoints, props.points);
    if (dataChanged) {
      previousPoints = (props.points ?? []).map(({ id, coordinates, label, description }) => ({
        id, coordinates: [coordinates?.[0], coordinates?.[1]], label, description,
      }));
      if (map && styleReady) updatePointSource(map, validPoints(props.points));
    }

    if (selectedRegionChanged) {
      hover = null;
      hoverProvince = null;
      hoverComune = null;
      geography.provinces = emptyFeatureCollection;
      geographyErrors.delete("provinces");
      geographyErrors.delete("comuni");

      const regionId = effectiveNext.selectedRegionId;
      if (regionId) {
        void loadRegionalProvinces(regionId).then(
          data => {
            if (abort.signal.aborted || props?.selectedRegionId !== regionId) return;
            geography.provinces = data;
            props?.onTerritoriesLoad?.("provinces", territoryOptions("provinces", data));
            restore();
          },
          error => {
            if (abort.signal.aborted || props?.selectedRegionId !== regionId) return;
            const detail = error instanceof Error ? error.message : "Network error";
            geographyErrors.set("provinces", `Unable to load provinces for region ${regionId}: ${detail}.`);
            reportErrors();
          },
        );
      }
    }

    if (selectedRegionChanged || selectedProvinceChanged) {
      hoverProvince = null;
      hoverComune = null;
      geography.comuni = emptyFeatureCollection;
      if (map && styleReady) syncSelectionSources(map, geography);
      geographyErrors.delete("comuni");

      const regionId = effectiveNext.selectedRegionId;
      const provinceId = selectedProvinceId(effectiveNext);
      if (regionId && provinceId) {
        void loadCommunesForProvince(regionId, provinceId).then(
          data => {
            if (abort.signal.aborted) return;
            if (props?.selectedRegionId === regionId
              && selectedProvinceId() === provinceId) {
              geography.comuni = data;
              props?.onTerritoriesLoad?.("comuni", territoryOptions("comuni", data));
              restore();
            }
          },
          error => {
            if (abort.signal.aborted
              || props?.selectedRegionId !== regionId
              || selectedProvinceId() !== provinceId) return;
            const detail = error instanceof Error ? error.message : "Network error";
            geographyErrors.set("comuni", `Unable to load communes for province ${provinceId}: ${detail}.`);
            reportErrors();
          },
        );
      }
    }

    if (!countryBounds) return;
    reportErrors();
    if (!map) {
      try {
        // Use the parsed style immediately when available, without awaiting the network.
        const style = readyBasemap
          ? latinBasemapLabels(readyBasemap, requestedStyles.language)
          : territoryMapStyle(effectiveNext.styles);
        loadingBasemap = Boolean(readyBasemap);
        setWorkerUrl(workerUrl);
        map = new Map({
          container,
          style,
          bounds: countryBounds,
          fitBoundsOptions: { padding: nextPadding, absolutePadding: true },
          attributionControl: false,
          maplibreLogo: false,
        });
      } catch {
        mapError = "Unable to initialize the map.";
        reportErrors();
        return;
      }
      map.on("style.load", onStyleLoad);
      if (readyBasemap) {
        readyBasemap = undefined;
        initialStyle = undefined;
        initialStyleRequest = undefined;
      } else if (initialStyle) {
        map.on("render", onTerritoryRender);
      }
      map.on("error", onMapError);
      map.on("click", onClick);
      map.on("mousemove", onMouseMove);
      map.on("moveend", onMoveEnd);
      map.on("resize", onMapResize);
      map.on("zoomstart", onZoomStart);
      map.getCanvas().addEventListener("mouseleave", leave);
    }
    if (mapAlreadyInitialized && basemapChanged) {
      preloadBasemap(null);
      map?.off("render", onTerritoryRender);
      cancelBasemapFade();
      styleReady = false;
      const url = protomapsStyleUrl(effectiveNext);
      loadingBasemap = Boolean(url);
      map?.setStyle(url ?? territoryMapStyle(effectiveNext.styles), {
        diff: false,
        transformStyle: url ? (_, style) => latinBasemapLabels(style, requestedStyles.language) : undefined,
      });
    }
    if (map && (!mapAlreadyInitialized || changes.background)) {
      const color = requestedStyles.background.color;
      map.getCanvas().style.backgroundColor = protomapsStyleUrl(effectiveNext) ? color : "";
      if (styleReady && map.getLayer(BASEMAP_COVER)) map.setPaintProperty(BASEMAP_COVER, "background-color", color);
    }
    if (!mapAlreadyInitialized || changes.controls) syncMapControls(effectiveNext);
    if (mapAlreadyInitialized && selectionCleared) {
      lastNavigation = "";
      if (effectiveNext.autoNavigate !== false && !selectingPoint && !countryFitRequestedByClick) {
        fitCountry(MAP_NAVIGATION_DURATION, { force: true, resize: false });
      }
    } else if (mapAlreadyInitialized && countryPaddingChanged && !hasSelection(effectiveNext)) {
      fitCountry(COUNTRY_BOUNDS_PADDING_ANIMATION_DURATION, { force: true });
    }
    if (selectionChanged) countryFitRequestedByClick = false;
    if (!styleReady) return;
    syncInteraction();
    if (changes.paint || selectionChanged || clearingHover) paintOverlays();
    if (changes.paint) updateLabelTextSizes();
    if (shouldNavigate) navigate(props.selectedRegionId, null);
    if (dataChanged || visibilityChanged) reportVisiblePointIds();
  }

  const observer = new ResizeObserver(entries => {
    const { width, height } = entries[0].contentRect;
    if (previousContainerSize && previousContainerSize[0] === width && previousContainerSize[1] === height) return;
    const hadPreviousSize = previousContainerSize !== undefined;
    previousContainerSize = [width, height];
    if (!hadPreviousSize) return;

    if (resizeFitTimer !== undefined) window.clearTimeout(resizeFitTimer);
    resizeFitTimer = window.setTimeout(() => {
      resizeFitTimer = undefined;
      fitCountry();
    }, COUNTRY_RESIZE_DEBOUNCE_DURATION);
  });
  observer.observe(container);

  const geographyFiles = [
    ["country", countryUrl],
    ["regions", regionsUrl],
  ]
  for (const file of geographyFiles) {
    const source  = file[0] as TerritoryLevel;
    const url  = file[1] as string;
    void loadGeography(url, abort.signal).then(
      /** Adds each available source independently of the other requests. */
      data => {
        if (abort.signal.aborted) return;
        const collection = normalizeTerritories(data);
        geography[source] = collection;
        if (props?.onTerritoriesLoad) {
          props.onTerritoriesLoad(source, territoryOptions(source, collection));
        }
        if (source === "country" && props) {
          const bbox = collection.bbox;
          if (bbox?.length === 4 && bbox.every(Number.isFinite)) {
            countryBounds = bbox as [number, number, number, number];
            if (incomingProps) update(incomingProps);
          } else {
            geographyErrors.set("country", "Unable to initialize the map: country GeoJSON must include a 2D bbox.");
            reportErrors();
          }
          return;
        }
        restore();
      },
      /** Reports a failed source while allowing other requests to finish. */
      error => {
        if (abort.signal.aborted) return;
        const detail = error instanceof Error ? error.message : "Network error";
        geographyErrors.set(source, `Unable to load ${source}: ${detail}.`);
        reportErrors();
        syncOverlays();
      },
    );
  }

  return {
    update,
    selectTerritory,
    /** Cancels geography requests, unregisters handlers, and removes the MapLibre map. */
    dispose() {
      abort.abort();
      initialStyleRequest?.abort();
      if (resizeFitTimer !== undefined) window.clearTimeout(resizeFitTimer);
      observer.disconnect();
      if (!map) return;
      map.off("render", onTerritoryRender);
      cancelBasemapFade();
      map.off("style.load", onStyleLoad);
      map.off("error", onMapError);
      map.off("click", onClick);
      map.off("mousemove", onMouseMove);
      map.off("moveend", onMoveEnd);
      map.off("resize", onMapResize);
      map.off("zoomstart", onZoomStart);
      map.getCanvas().removeEventListener("mouseleave", leave);
      map.remove();
    },
  };
}
