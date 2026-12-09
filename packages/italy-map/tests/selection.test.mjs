import assert from "node:assert/strict";
import { test } from "vitest";
import { navigationTarget, territoryNavigation, toggleTerritory } from "../selection.ts";

const feature = (id, geometry, properties = {}) => ({
  type: "Feature",
  id,
  properties: { shapeID: id, ...properties },
  geometry,
});

const point = (coordinates = [15, 37]) => ({ type: "Point", coordinates });

/** Verifies toggling removes only the same level-and-ID pair. */
test("toggleTerritory toggles one territory without removing other hierarchy levels", () => {
  const region = { level: "regions", id: "19" };
  const province = { level: "provinces", id: "081" };
  const commune = { level: "comuni", id: "081001" };
  const selection = [region, province, commune];

  assert.deepEqual(toggleTerritory(selection, province), [region, commune]);
  assert.deepEqual(toggleTerritory([region, province], { level: "comuni", id: "081" }), [
    region,
    province,
    { level: "comuni", id: "081" },
  ]);
  assert.deepEqual(selection, [region, province, commune]);
});

/** Verifies territory navigation combines loaded geometry and emits a stable key. */
test("territoryNavigation combines matching geometries and ignores duplicates or missing features", () => {
  const provinceGeometry = point([12, 38]);
  const communeGeometry = point([13, 39]);
  const selection = [
    { level: "comuni", id: "081001" },
    { level: "provinces", id: "081" },
    { level: "provinces", id: "081" },
    { level: "comuni", id: "missing" },
  ];
  const result = territoryNavigation(selection, {
    provinces: { type: "FeatureCollection", features: [feature("081", provinceGeometry)] },
    comuni: { type: "FeatureCollection", features: [feature("081001", communeGeometry)] },
  });

  assert.deepEqual(result, {
    key: '["comuni:081001","provinces:081"]',
    geometry: { type: "GeometryCollection", geometries: [communeGeometry, provinceGeometry] },
  });
  assert.equal(territoryNavigation([{ level: "provinces", id: "absent" }], {}), null);
});

/** Verifies a selected map point takes precedence over a region camera target. */
test("navigationTarget prioritizes a valid point, resolves a region, and ignores unknown IDs", () => {
  const regions = [feature("19", point([12, 38]))];
  const points = [{ id: "station-1", coordinates: [13, 38] }];

  assert.deepEqual(
    navigationTarget(regions, points, "19", "station-1"),
    {
      kind: "point",
      key: "point:station-1:13,38",
      point: points[0],
    },
  );
  assert.equal(navigationTarget(regions, points, "19", null).kind, "region");
  assert.equal(navigationTarget(regions, points, "unknown", "unknown"), null);
});
