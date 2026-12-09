import type { Feature, FeatureCollection, Geometry, Position } from "geojson";

/** Returns the GeoJSON feature ID, falling back to shapeID and then an empty string. */
export function regionId(feature: Feature): string {
  return String(
    feature.id
      ?? feature.properties?.shapeID
      ?? feature.properties?.reg_istat_code
      ?? feature.properties?.prov_istat_code
      ?? feature.properties?.com_istat_code
      ?? "",
  );
}

/** Assigns stable feature IDs to a copy of the region collection without modifying the input. */
export function normalizeTerritories(data: FeatureCollection): FeatureCollection {
  return {
    ...data,
    features: data.features.map(feature => {
      const id = regionId(feature);
      // Vector tile IDs are numeric, so keep the exact GeoJSON ID in a string property as well.
      return { ...feature, id, properties: { ...feature.properties, territoryId: id } };
    }),
  };
}

/** Normalizes ISTAT province properties to the territory fields used by map layers. */
export function normalizeProvinces(data: FeatureCollection): FeatureCollection {
  return {
    ...data,
    features: data.features.map(feature => {
      const properties = feature.properties ?? {};
      const id = String(properties.prov_istat_code ?? "");
      return {
        ...feature,
        id,
        properties: {
          ...properties,
          shapeID: id,
          shapeName: String(properties.prov_name ?? id),
          territoryId: id,
        },
      };
    }),
  };
}

/** Normalizes municipality ISTAT codes and names to the territory fields used by map layers. */
export function normalizeCommunes(data: FeatureCollection): FeatureCollection {
  return {
    ...data,
    features: data.features.map(feature => {
      const properties = feature.properties ?? {};
      const id = String(properties.com_istat_code ?? "");
      if (!id) throw new Error("Municipality is missing com_istat_code.");
      const shapeName = String(properties.name ?? id);
      return {
        ...feature,
        id,
        properties: { ...properties, shapeID: id, shapeName, territoryId: id },
      };
    }),
  };
}

/** Selects only provinces assigned to the requested ISTAT region code. */
export function provincesInRegion(data: FeatureCollection, regionCode: string): FeatureCollection {
  return {
    ...data,
    features: data.features.filter(feature => String(feature.properties?.reg_istat_code ?? "") === regionCode),
  };
}

/** Returns southwest and northeast corners for the geometry, or null when no finite western bound is available. */
export function geometryBounds(geometry: Geometry): [[number, number], [number, number]] | null {
  const bounds: [[number, number], [number, number]] = [[Infinity, Infinity], [-Infinity, -Infinity]];
  /** Walks nested coordinate arrays and extends the accumulated bounds for each position. */
  function visit(value: Position | Position[] | Position[][] | Position[][][]) {
    if (typeof value[0] === "number") {
      const point = value as Position;
      bounds[0][0] = Math.min(bounds[0][0], point[0]);
      bounds[0][1] = Math.min(bounds[0][1], point[1]);
      bounds[1][0] = Math.max(bounds[1][0], point[0]);
      bounds[1][1] = Math.max(bounds[1][1], point[1]);
      return;
    }

    for (const child of value) visit(child as Position);
  }
  if (geometry.type === "GeometryCollection") {
    for (const child of geometry.geometries) {
      const childBounds = geometryBounds(child);
      if (childBounds) {
        visit(childBounds[0]);
        visit(childBounds[1]);
      }
    }
  } else {
    visit(geometry.coordinates);
  }

  return Number.isFinite(bounds[0][0]) ? bounds : null;
}

/** Fetches and parses one GeoJSON collection using the supplied abort signal. */
export async function loadGeography(url: string, signal: AbortSignal): Promise<FeatureCollection> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = await response.json();
  if (data?.type !== "FeatureCollection" || !Array.isArray(data.features)) {
    throw new Error("Expected a GeoJSON FeatureCollection.");
  }
  return data;
}
