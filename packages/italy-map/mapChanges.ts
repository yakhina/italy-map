import type { resolveStyles } from "./styles";
import type { ItalyMapProps, MapPoint } from "./types";

type Styles = ReturnType<typeof resolveStyles>;

// Only traverse style tokens (including dash arrays and label expressions).
function sameToken(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every(key =>
    Object.hasOwn(b, key) && sameToken(Reflect.get(a, key), Reflect.get(b, key)));
}

export function styleChanges(previous: Styles | undefined, next: Styles) {
  const basemap = !!previous && (previous.basemap !== next.basemap ||
    (next.basemap !== "none" && (previous.language !== next.language ||
      previous.protomapsApiKey?.trim() !== next.protomapsApiKey?.trim())));
  return {
    basemap,
    controls: basemap || previous?.attributionCompact !== next.attributionCompact ||
      previous?.maplibreLogo !== next.maplibreLogo,
    background: basemap || previous?.background.color !== next.background.color,
    paint: !previous || previous.showTerritoryNames !== next.showTerritoryNames ||
      !sameToken(previous.background, next.background) ||
      !sameToken(previous.points, next.points) || !sameToken(previous.rendering, next.rendering) ||
      !sameToken(previous.country, next.country) || !sameToken(previous.regions, next.regions) ||
      !sameToken(previous.provinces, next.provinces) || !sameToken(previous.comuni, next.comuni),
  };
}

export function hasSelectionChanged(previous: ItalyMapProps | undefined, next: ItalyMapProps) {
  const before = previous?.selectedTerritories ?? [];
  const after = next.selectedTerritories ?? [];
  return previous?.selectedRegionId !== next.selectedRegionId ||
    previous?.selectedPointId !== next.selectedPointId || before.length !== after.length ||
    after.some(({ level, id }, index) => level !== before[index].level || id !== before[index].id);
}

export function cameraChanged(previous: ItalyMapProps | undefined, next: ItalyMapProps) {
  return previous?.autoNavigate !== next.autoNavigate ||
    previous?.regionSelectionZoom !== next.regionSelectionZoom ||
    previous?.provinceSelectionZoom !== next.provinceSelectionZoom ||
    previous?.communeViewZoom !== next.communeViewZoom;
}

// Keep only fields consumed by pointCollection. A caller may reuse a mutated array.
export function pointsChanged(before: MapPoint[], after: MapPoint[] = []) {
  return before.length !== after.length || after.some((point, index) => {
    const old = before[index];
    return old.id !== point.id || old.label !== point.label || old.description !== point.description ||
      !Object.is(old.coordinates?.[0], point.coordinates?.[0]) ||
      !Object.is(old.coordinates?.[1], point.coordinates?.[1]);
  });
}
