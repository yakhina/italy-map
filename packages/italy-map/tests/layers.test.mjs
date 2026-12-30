import assert from "node:assert/strict";
import { test } from "vitest";
import { paintLayers } from "../layers.ts";

const territoryLevels = ["country", "regions", "provinces", "comuni"];
const layerIds = [
  "country-fill",
  ...territoryLevels.slice(1).flatMap(level => [`${level}-fill`, `${level}-border`]),
  "regions-labels",
  "provinces-labels",
  "comuni-labels",
  "points-visible",
  "points-hit",
  "map-background",
];

/** Creates a MapLibre layer mock that records paint and layout properties. */
function createMapMock() {
  const layers = new Map(layerIds.map(id => [id, { id, paint: {}, layout: {} }]));

  return {
    getLayer: id => layers.get(id),
    setPaintProperty(id, property, value) {
      const layer = layers.get(id);
      layers.set(id, { ...layer, paint: { ...layer.paint, [property]: value } });
    },
    setLayoutProperty(id, property, value) {
      const layer = layers.get(id);
      layers.set(id, { ...layer, layout: { ...layer.layout, [property]: value } });
    },
    paint: (id, property) => layers.get(id).paint[property],
    layout: (id, property) => layers.get(id).layout[property],
  };
}

/** Builds the expected MapLibre expression for selected and hovered territory IDs. */
function fillColorExpression(selectedIds, hoverId, selectedFill, fill) {
  return [
    "case",
    [
      "any",
      ["in", ["get", "territoryId"], ["literal", selectedIds]],
      ["==", ["get", "territoryId"], hoverId ?? ""],
    ],
    selectedFill,
    fill,
  ];
}

/** Creates distinct styles so a value routed from the wrong level is detectable. */
function distinctStyles() {
  return Object.fromEntries(territoryLevels.map((level, index) => [level, {
    fill: `${level}-fill-color`,
    fillOpacity: 0.11 + index * 0.1,
    selectedFill: `${level}-selected-fill`,
    border: `${level}-border-color`,
    borderWidth: index + 1,
    borderStyle: index % 2 === 0 ? "dashed" : "solid",
    borderDashArray: [index + 1, index + 2],
    borderOpacity: 0.12 + index * 0.1,
  }]));
}

/** Verifies that each territory style is applied only to its matching fill and border layers. */
test("paintLayers routes each territory style to its own layers", () => {
  const map = createMapMock();
  const styles = distinctStyles();

  paintLayers(map, { styles }, null);

  for (const [index, level] of territoryLevels.entries()) {
    const style = styles[level];
    const selectedIds = [];
    assert.deepEqual(
      map.paint(`${level}-fill`, "fill-color"),
      level === "country"
        ? style.fill
        : fillColorExpression(selectedIds, null, style.selectedFill, style.fill),
    );
    assert.equal(map.paint(`${level}-fill`, "fill-opacity"), style.fillOpacity);
    if (level === "country") continue;
    assert.equal(map.paint(`${level}-border`, "line-color"), style.border);
    assert.equal(map.paint(`${level}-border`, "line-width"), style.borderWidth);
    assert.equal(map.paint(`${level}-border`, "line-opacity"), style.borderOpacity);
    assert.deepEqual(
      map.paint(`${level}-border`, "line-dasharray"),
      style.borderStyle === "dashed" ? style.borderDashArray : null,
    );
    assert.equal(style.fillOpacity, 0.11 + index * 0.1);
  }
});

/** Verifies selectedFill routing for selected regions, provinces, and comuni. */
test("paintLayers uses the matching selectedFill for selected territories", () => {
  const cases = [
    {
      level: "regions",
      props: { selectedRegionId: "region-selected" },
      selectedIds: ["region-selected"],
    },
    {
      level: "regions",
      props: { selectedTerritories: [{ level: "regions", id: "region-selected" }] },
      selectedIds: ["region-selected"],
    },
    {
      level: "provinces",
      props: {
        selectedTerritories: [
          { level: "provinces", id: "province-selected" },
          { level: "comuni", id: "unrelated-comune" },
        ],
      },
      selectedIds: ["province-selected"],
    },
    {
      level: "comuni",
      props: { selectedTerritories: [{ level: "comuni", id: "comune-selected" }] },
      selectedIds: ["comune-selected"],
    },
  ];

  for (const { level, props, selectedIds } of cases) {
    const map = createMapMock();
    const styles = distinctStyles();
    paintLayers(map, { styles, ...props }, null);

    assert.deepEqual(
      map.paint(`${level}-fill`, "fill-color"),
      fillColorExpression(selectedIds, null, styles[level].selectedFill, styles[level].fill),
    );
  }
});

/** Verifies that hover uses the matching selectedFill at every interactive territory level. */
test("paintLayers uses the matching selectedFill for hovered territories", () => {
  const cases = [
    { level: "regions", hoverArgs: ["region-hover"] },
    { level: "provinces", hoverArgs: [null, "province-hover"] },
    { level: "comuni", hoverArgs: [null, null, "comune-hover"] },
  ];

  for (const { level, hoverArgs } of cases) {
    const map = createMapMock();
    const styles = distinctStyles();
    paintLayers(map, { styles }, ...hoverArgs);

    assert.deepEqual(
      map.paint(`${level}-fill`, "fill-color"),
      fillColorExpression([], hoverArgs.find(Boolean), styles[level].selectedFill, styles[level].fill),
    );
  }
});

/** Verifies point appearance, selected color, hit radius, and configurable minimum widths. */
test("paintLayers applies point styles and clamps values to rendering minimums", () => {
  const map = createMapMock();
  const styles = {
    rendering: { minStyleValue: 2 },
    points: {
      color: "#112233",
      selectedColor: "#445566",
      radius: 1,
      strokeColor: "#778899",
      strokeWidth: 0.5,
      hitRadius: 4,
    },
  };

  paintLayers(map, { styles, selectedPointId: "station-1" }, null);

  assert.deepEqual(map.paint("points-visible", "circle-color"), [
    "case", ["==", ["get", "id"], "station-1"], "#445566", "#112233",
  ]);
  assert.equal(map.paint("points-visible", "circle-radius"), 2);
  assert.equal(map.paint("points-visible", "circle-stroke-color"), "#778899");
  assert.equal(map.paint("points-visible", "circle-stroke-width"), 2);
  assert.equal(map.paint("points-hit", "circle-radius"), 4);
});

/** Verifies label visibility, selected-feature suppression, text sizing, and hover colors. */
test("paintLayers applies label settings for selections and hover states", () => {
  const map = createMapMock();
  const styles = {
    showTerritoryNames: true,
    regions: { territoryLabels: { textColor: "region-text", hoverTextColor: "region-hover", show: true, font: "Region Font", textSize: 13 } },
    provinces: { territoryLabels: { textColor: "province-text", hoverTextColor: "province-hover", show: true, font: "Province Font", textSize: 14 } },
    comuni: { territoryLabels: { textColor: "comune-text", hoverTextColor: "comune-hover", show: true, font: "Comune Font", textSize: 15 } },
  };

  paintLayers(map, {
    styles,
    selectedRegionId: "19",
    selectedTerritories: [
      { level: "provinces", id: "081" },
      { level: "comuni", id: "081001" },
    ],
  }, "19", "081", "081001");

  assert.equal(map.layout("regions-labels", "visibility"), "none");
  assert.equal(map.layout("provinces-labels", "visibility"), "visible");
  assert.equal(map.layout("provinces-labels", "text-field")[2], "");
  assert.equal(map.layout("comuni-labels", "visibility"), "visible");
  assert.deepEqual(map.paint("regions-labels", "text-color"), [
    "case", ["==", ["get", "territoryId"], "19"], "region-hover", "region-text",
  ]);
  assert.deepEqual(map.paint("comuni-labels", "text-color"), [
    "case", ["==", ["get", "territoryId"], "081001"], "comune-hover", "comune-text",
  ]);
  assert.equal(map.layout("provinces-labels", "text-size"), 14);
  assert.deepEqual(map.layout("comuni-labels", "text-font"), ["Comune Font"]);
});

/** Verifies global label visibility can hide labels at every territory level. */
test("paintLayers hides labels when showTerritoryNames is false", () => {
  const map = createMapMock();

  paintLayers(map, { styles: { showTerritoryNames: false }, selectedRegionId: null }, null);

  assert.equal(map.layout("regions-labels", "visibility"), "none");
  assert.equal(map.layout("provinces-labels", "visibility"), "none");
  assert.equal(map.layout("comuni-labels", "visibility"), "none");
});
