import type { FeatureCollection } from "geojson";
import { loadGeography, normalizeProvinces } from "./geography";

const regionalAssets = import.meta.glob("./assets/generated/provinces/*.geojson", {
  import: "default",
  query: "?url",
}) as Record<string, () => Promise<string>>;

const cache = new Map<string, Promise<FeatureCollection>>();

/** Loads and caches only the province boundaries for the requested region. */
export function loadRegionalProvinces(regionId: string): Promise<FeatureCollection> {
  const regionCode = String(Number(regionId));
  if (!/^\d+$/.test(regionCode) || regionCode === "0") {
    return Promise.reject(new Error(`Invalid ISTAT region code: ${regionId}`));
  }

  const cached = cache.get(regionCode);
  if (cached) return cached;

  const assetPath = `./assets/generated/provinces/limits_R_${regionCode}_provinces.geojson`;
  const loadAssetUrl = regionalAssets[assetPath];
  if (!loadAssetUrl) return Promise.reject(new Error(`No province asset for region ${regionId}.`));

  const request = loadAssetUrl()
    .then(url => loadGeography(url, new AbortController().signal))
    .then(normalizeProvinces);

  cache.set(regionCode, request);
  void request.catch(() => cache.delete(regionCode));
  return request;
}
