import type { FeatureCollection } from "geojson";
import type { MapPoint } from "./types";

/** Keeps the first valid point per nonempty ID and discards non-finite or out-of-range coordinates. */
export function validPoints(points: MapPoint[] = []): MapPoint[] {
  const ids = new Set<string>();
  return points.filter(point => {
    const [lng, lat] = point.coordinates ?? [];
    if (!point.id || ids.has(point.id) || !Number.isFinite(lng) || !Number.isFinite(lat) || Math.abs(lng) > 180 || Math.abs(lat) > 90) return false;
    ids.add(point.id);
    return true;
  });
}
/** Converts points to GeoJSON features with copied coordinates and their original IDs and metadata. */
export function pointCollection(points: MapPoint[]): FeatureCollection {
  return {
    type: "FeatureCollection",
    features: points.map(({ id, label, description, coordinates }) => ({
      type: "Feature",
      id,
      properties: { id, label, description },
      geometry: { type: "Point", coordinates: [...coordinates] },
    })),
  };
}
