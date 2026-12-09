import assert from "node:assert/strict";
import { test } from "vitest";
import { defaultTerritoryStyles, resolveStyles, territoryMapStyle } from "../styles.ts";

const territoryLevels = ["country", "regions", "provinces", "comuni"];

/** Verifies that every territory level resolves to its own complete defaults. */
test("resolveStyles returns defaults for all territory levels", () => {
  const resolved = resolveStyles();

  for (const level of territoryLevels) {
    assert.deepEqual(resolved[level], defaultTerritoryStyles[level]);
  }
  assert.equal("fillOpacity" in resolved.rendering, false);
});

/** Verifies that each territory level keeps its own supplied paint values. */
test("resolveStyles keeps territory style overrides independent", () => {
  const overrides = {
    country: {
      fill: "country-fill",
      fillOpacity: 0.11,
      selectedFill: "country-selected-fill",
      border: "country-border",
      borderWidth: 1.1,
      borderStyle: "solid",
      borderDashArray: [1, 2],
      borderOpacity: 0.12,
    },
    regions: {
      fill: "regions-fill",
      fillOpacity: 0.21,
      selectedFill: "regions-selected-fill",
      border: "regions-border",
      borderWidth: 2.1,
      borderStyle: "dashed",
      borderDashArray: [2, 3],
      borderOpacity: 0.22,
    },
    provinces: {
      fill: "provinces-fill",
      fillOpacity: 0.31,
      selectedFill: "provinces-selected-fill",
      border: "provinces-border",
      borderWidth: 3.1,
      borderStyle: "solid",
      borderDashArray: [3, 4],
      borderOpacity: 0.32,
    },
    comuni: {
      fill: "comuni-fill",
      fillOpacity: 0.41,
      selectedFill: "comuni-selected-fill",
      border: "comuni-border",
      borderWidth: 4.1,
      borderStyle: "dashed",
      borderDashArray: [4, 5],
      borderOpacity: 0.42,
    },
  };
  const resolved = resolveStyles(overrides);

  for (const level of territoryLevels) {
    assert.deepEqual(resolved[level], {
      ...defaultTerritoryStyles[level],
      ...overrides[level],
    });
  }
});

/** Verifies that a partial override changes only the requested level and preserves other defaults. */
test("resolveStyles applies partial overrides without changing other levels", () => {
  const resolved = resolveStyles({ provinces: { fillOpacity: 0.37 } });

  assert.equal(resolved.provinces.fillOpacity, 0.37);
  assert.equal(resolved.provinces.borderOpacity, defaultTerritoryStyles.provinces.borderOpacity);

  for (const level of territoryLevels.filter(level => level !== "provinces")) {
    assert.deepEqual(resolved[level], defaultTerritoryStyles[level]);
  }
});

/** Verifies nested style values merge independently and retain unspecified label and point defaults. */
test("resolveStyles merges label and point overrides without dropping defaults", () => {
  const resolved = resolveStyles({
    regions: { territoryLabels: { textColor: "#123456", show: false } },
    points: { selectedColor: "#abcdef" },
  });

  assert.equal(resolved.regions.territoryLabels.textColor, "#123456");
  assert.equal(resolved.regions.territoryLabels.show, false);
  assert.equal(resolved.regions.territoryLabels.font, defaultTerritoryStyles.regions.territoryLabels.font);
  assert.equal(resolved.points.selectedColor, "#abcdef");
  assert.equal(resolved.points.radius, defaultTerritoryStyles.points.radius);
});

/** Verifies the no-basemap style translates configured background values to MapLibre's style schema. */
test("territoryMapStyle maps background configuration to a MapLibre style", () => {
  const style = territoryMapStyle({ background: { color: "#123456", opacity: 0.42 } });

  assert.equal(style.version, 8);
  assert.deepEqual(style.sources, {});
  assert.deepEqual(style.layers, [{
    id: "map-background",
    type: "background",
    paint: {
      "background-color": "#123456",
      "background-opacity": 0.42,
    },
  }]);
});
