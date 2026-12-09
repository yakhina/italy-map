import type { FeatureCollection } from "geojson";
import { normalizeCommunes } from "./geography";

const provincialAssets = import.meta.glob("./assets/generated/municipalities/*.geojson", {
  import: "default",
  query: "?url",
}) as Record<string, () => Promise<string>>;

const cache = new Map<string, Promise<FeatureCollection>>();

/** Loads and caches only the municipality asset for the selected province. */
export function loadCommunesForProvince(regionId: string, provinceId: string): Promise<FeatureCollection> {
  const regionCode = String(Number(regionId));
  const key = `${regionCode}:${provinceId}`;
  const cached = cache.get(key);
  if (cached) return cached;

  if (!/^\d+$/.test(regionCode) || regionCode === "0" || !/^\d{3}$/.test(provinceId)) {
    return Promise.reject(new Error(`Invalid ISTAT codes for province ${provinceId} in region ${regionId}.`));
  }

  const assetPath = `./assets/generated/municipalities/limits_R_${regionCode}_P_${provinceId}_municipalities.geojson`;
  const loadAssetUrl = provincialAssets[assetPath];
  if (!loadAssetUrl) return Promise.reject(new Error(`No municipality asset for province ${provinceId}.`));

  const request = loadAssetUrl()
    .then(assetUrl => fetch(assetUrl))
    .then(response => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json() as Promise<FeatureCollection>;
    })
    .then(data => {
      if (data?.type !== "FeatureCollection" || !Array.isArray(data.features)) {
        throw new Error("Expected a FeatureCollection.");
      }
      return normalizeCommunes(data);
    });

  cache.set(key, request);
  void request.catch(() => cache.delete(key));
  return request;
}
