import assert from "node:assert/strict";
import { afterEach, test, vi } from "vitest";
import {
  geometryBounds,
  loadGeography,
  normalizeCommunes,
  normalizeProvinces,
  normalizeTerritories,
  provincesInRegion,
  regionId,
} from "../geography.ts";

afterEach(() => vi.unstubAllGlobals());

const feature = properties => ({
  type: "Feature",
  properties,
  geometry: { type: "Point", coordinates: [15, 37] },
});

/** Verifies the documented feature ID and ISTAT fallback order. */
test("regionId uses feature ID, shape ID, then ISTAT codes in order", () => {
  const cases = [
    [{ id: 7, properties: { shapeID: "shape", reg_istat_code: "19" } }, "7"],
    [feature({ shapeID: "shape", reg_istat_code: "19" }), "shape"],
    [feature({ reg_istat_code: "19" }), "19"],
    [feature({ prov_istat_code: "081" }), "081"],
    [feature({ com_istat_code: "081001" }), "081001"],
    [feature({}), ""],
  ];

  for (const [territory, expectedId] of cases) {
    assert.equal(regionId(territory), expectedId);
  }
});

/** Verifies territory IDs are normalized without mutating features or renaming source properties. */
test("normalizeTerritories adds IDs and preserves original region names", () => {
  const sourceFeature = feature({ shapeID: "19", reg_name: "Sicilia" });
  const source = { type: "FeatureCollection", features: [sourceFeature] };
  const original = structuredClone(source);
  const normalized = normalizeTerritories(source);

  assert.equal(normalized.features[0].id, "19");
  assert.equal(normalized.features[0].properties.territoryId, "19");
  assert.equal(normalized.features[0].properties.reg_name, "Sicilia");
  assert.equal(sourceFeature.id, undefined);
  assert.equal(sourceFeature.properties.territoryId, undefined);
  assert.deepEqual(source, original);
});

/** Verifies province ISTAT codes and names are mapped to the properties expected by layers. */
test("normalizeProvinces maps ISTAT code and name without mutating input", () => {
  const sourceFeature = feature({ prov_istat_code: "081", prov_name: "Trapani", reg_istat_code: "19" });
  const source = { type: "FeatureCollection", features: [sourceFeature] };
  const normalized = normalizeProvinces(source);

  assert.equal(normalized.features[0].id, "081");
  assert.equal(normalized.features[0].properties.shapeID, "081");
  assert.equal(normalized.features[0].properties.shapeName, "Trapani");
  assert.equal(normalized.features[0].properties.territoryId, "081");
  assert.equal(sourceFeature.id, undefined);
  assert.equal(sourceFeature.properties.shapeName, undefined);
});

/** Verifies municipality IDs and names are normalized and missing ISTAT codes are rejected. */
test("normalizeCommunes maps municipality data and rejects missing ISTAT codes", () => {
  const sourceFeature = feature({ com_istat_code: "081001", name: "Alcamo" });
  const normalized = normalizeCommunes({ type: "FeatureCollection", features: [sourceFeature] });

  assert.equal(normalized.features[0].id, "081001");
  assert.equal(normalized.features[0].properties.shapeID, "081001");
  assert.equal(normalized.features[0].properties.shapeName, "Alcamo");
  assert.equal(normalized.features[0].properties.territoryId, "081001");
  assert.throws(
    () => normalizeCommunes({ type: "FeatureCollection", features: [feature({ name: "Missing code" })] }),
    /Municipality is missing com_istat_code/,
  );
});

/** Verifies bounds include all disconnected MultiPolygon parts and empty geometry returns null. */
test("geometryBounds covers every MultiPolygon part and handles empty geometry", () => {
  const geometry = {
    type: "MultiPolygon",
    coordinates: [
      [[[1, 2], [3, 4], [1, 2]]],
      [[[10, -5], [12, 0], [10, -5]]],
    ],
  };

  assert.deepEqual(geometryBounds(geometry), [[1, -5], [12, 4]]);
  assert.equal(geometryBounds({ type: "Polygon", coordinates: [] }), null);
});

/** Verifies bounds walk nested coordinates and GeometryCollections consistently. */
test("geometryBounds supports every GeoJSON geometry shape", () => {
  const geometries = [
    [{ type: "Point", coordinates: [4, 5] }, [[4, 5], [4, 5]]],
    [{ type: "MultiPoint", coordinates: [[4, 5], [8, 1]] }, [[4, 1], [8, 5]]],
    [{ type: "LineString", coordinates: [[4, 5], [8, 1]] }, [[4, 1], [8, 5]]],
    [{ type: "MultiLineString", coordinates: [[[4, 5], [8, 1]], [[-2, 9], [3, 0]]] }, [[-2, 0], [8, 9]]],
    [{ type: "Polygon", coordinates: [[[4, 5], [8, 1], [-2, 9], [4, 5]]] }, [[-2, 1], [8, 9]]],
    [{ type: "GeometryCollection", geometries: [
      { type: "Point", coordinates: [4, 5] },
      { type: "LineString", coordinates: [[8, 1], [-2, 9]] },
    ] }, [[-2, 1], [8, 9]]],
  ];

  for (const [geometry, bounds] of geometries) {
    assert.deepEqual(geometryBounds(geometry), bounds, geometry.type);
  }
});

/** Verifies filtering uses exact ISTAT region codes and returns a new collection. */
test("provincesInRegion selects only provinces assigned to the exact region", () => {
  const sicily = feature({ prov_istat_code: "081", reg_istat_code: "19" });
  const sardinia = feature({ prov_istat_code: "090", reg_istat_code: "20" });
  const source = { type: "FeatureCollection", features: [sicily, sardinia] };
  const original = structuredClone(source);

  const result = provincesInRegion(source, "19");

  assert.deepEqual(result.features, [sicily]);
  assert.notEqual(result, source);
  assert.deepEqual(source, original);
  assert.deepEqual(provincesInRegion(source, "1").features, []);
});

/** Verifies loadGeography rejects HTTP failures and malformed FeatureCollections. */
test("loadGeography rejects HTTP errors and invalid GeoJSON payloads", async () => {
  let response = new Response("error", { status: 503 });
  vi.stubGlobal("fetch", vi.fn(async () => response));
  await assert.rejects(loadGeography("/territories.geojson", new AbortController().signal), /HTTP 503/);

  const invalidPayloads = [
    { type: "Feature", geometry: null, properties: {} },
    { type: "FeatureCollection" },
    { type: "FeatureCollection", features: null },
  ];
  for (const payload of invalidPayloads) {
    response = new Response(JSON.stringify(payload), { status: 200 });
    await assert.rejects(
      loadGeography("/territories.geojson", new AbortController().signal),
      /Expected a GeoJSON FeatureCollection/,
    );
  }
});

test("precomputed bounds match the packaged overview of all 20 regions", async () => {
  const { readFile } = await import("node:fs/promises");
  const { regionBounds } = await import("../assets/generated/regionBounds.ts");
  const file = new URL("../assets/generated/limits_IT_regions.geojson", import.meta.url);
  const regions = JSON.parse(await readFile(file, "utf8"));
  assert.equal(regions.features.length, 20);
  assert.deepEqual(regionBounds, regions.bbox);
});
