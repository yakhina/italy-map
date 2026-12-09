import type { Feature, FeatureCollection, Geometry } from "geojson";
import type { MapPoint, Territory, TerritoryLevel } from "./types";
import { regionId } from "./geography";

/** Resolves a selected point before a selected region and returns a key for deduplicating camera moves. Returns null when neither ID matches. */
export function navigationTarget(
  regions: Feature[],
  points: MapPoint[],
  selectedRegionId: string | null | undefined,
  selectedPointId: string | null | undefined,
) {
  const point = points.find(item => item.id === selectedPointId);
  if (point) return { kind: "point", key: `point:${point.id}:${point.coordinates.join()}`, point } as const;

  const region = regions.find(item => regionId(item) === selectedRegionId);
  if (region) return { kind: "region", key: `region:${regionId(region)}`, region } as const;

  return null;
}

/** Adds a territory or removes the existing entry for the same level and ID. */
export function toggleTerritory(selection: readonly Territory[], territory: Territory): Territory[] {
  const remaining = selection.filter(item => item.level !== territory.level || item.id !== territory.id);
  return remaining.length === selection.length ? [...selection, territory] : remaining;
}

/** Returns the combined geometry and a stable camera key for the loaded selection. */
export function territoryNavigation(
  selection: readonly Territory[],
  territories: Partial<Record<TerritoryLevel, FeatureCollection>>,
) {
  const keys = new Set<string>();
  const geometries: Geometry[] = [];
  for (const { id, level } of selection) {
    const key = `${level}:${id}`;
    if (keys.has(key)) continue;
    const feature = territories[level]?.features.find(item => regionId(item) === id);
    if (!feature) continue;
    keys.add(key);
    geometries.push(feature.geometry);
  }
  if (geometries.length === 0) return null;
  const geometry: Geometry = { type: "GeometryCollection", geometries };
  return { key: JSON.stringify([...keys].sort()), geometry };
}
