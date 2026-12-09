import assert from "node:assert/strict";
import { test } from "vitest";
import { pointCollection, validPoints } from "../points.ts";

/** Verifies invalid IDs and coordinates are discarded while valid boundary coordinates are retained. */
test("validPoints filters invalid IDs, duplicates, and out-of-range coordinates", () => {
  const first = { id: "station-1", coordinates: [180, 90], label: "First" };
  const points = [
    first,
    { id: "station-1", coordinates: [10, 10], label: "Duplicate" },
    { id: "", coordinates: [10, 10] },
    { id: "missing-coordinates" },
    { id: "bad-longitude", coordinates: [180.001, 10] },
    { id: "bad-latitude", coordinates: [10, -90.001] },
    { id: "not-finite", coordinates: [Number.NaN, 10] },
    { id: "not-finite-latitude", coordinates: [10, Number.POSITIVE_INFINITY] },
    { id: "origin", coordinates: [0, 0] },
  ];

  assert.deepEqual(validPoints(points), [first, { id: "origin", coordinates: [0, 0] }]);
});

/** Verifies a malformed first duplicate does not block a later valid point with the same ID. */
test("validPoints keeps the first valid occurrence of an ID", () => {
  const valid = { id: "station-1", coordinates: [12, 38] };

  assert.deepEqual(validPoints([
    { id: "station-1", coordinates: [181, 38] },
    valid,
    { id: "station-1", coordinates: [13, 39] },
  ]), [valid]);
});

/** Verifies pointCollection keeps point IDs and metadata and copies coordinate arrays. */
test("pointCollection creates GeoJSON point features without sharing coordinate arrays", () => {
  const coordinates = [12.5, 37.25];
  const point = { id: "station-1", coordinates, label: "Trapani", description: "Railway station" };
  const collection = pointCollection([point]);

  assert.deepEqual(collection, {
    type: "FeatureCollection",
    features: [{
      type: "Feature",
      id: "station-1",
      properties: { id: "station-1", label: "Trapani", description: "Railway station" },
      geometry: { type: "Point", coordinates: [12.5, 37.25] },
    }],
  });
  assert.notEqual(collection.features[0].geometry.coordinates, coordinates);
});
