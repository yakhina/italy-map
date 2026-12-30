import assert from "node:assert/strict";
import { test, vi } from "vitest";
import { applyTheme, themeStyles, themeToCssVariables } from "../themes/theme.ts";

/** Verifies theme values become stable CSS custom properties with CSS units where required. */
test("themeToCssVariables maps nested values and omits metadata and camera expressions", () => {
  const variables = themeToCssVariables({
    stylesKey: "sample",
    stylesName: "Sample",
    regions: {
      borderWidth: 1.5,
      borderDashArray: [2, 4],
      territoryLabels: {
        textSize: 12,
        textSizeByZoom: ["interpolate", ["linear"], ["zoom"], 4, 8],
      },
    },
  });

  assert.deepEqual(variables, {
    "--italy-map-regions-border-width": "1.5px",
    "--italy-map-regions-border-dash-array": "2 4",
    "--italy-map-regions-territory-labels-text-size": "12px",
  });
});

/** Verifies built-in themes update the target's CSS variables and active-theme marker. */
test("applyTheme applies built-in themes and updates the active theme", () => {
  const values = {};
  const target = {
    style: { setProperty: vi.fn((name, value) => { values[name] = value; }) },
    dataset: {},
  };

  assert.deepEqual(Object.keys(themeStyles).sort(), ["bianco", "carta", "celeste", "nero", "notturno"]);
  applyTheme("carta", target);
  assert.equal(target.dataset.italyMapTheme, "carta");
  assert.equal(values["--italy-map-regions-fill"], themeStyles.carta.regions.fill);

  applyTheme("notturno", target);
  assert.equal(target.dataset.italyMapTheme, "notturno");
  assert.equal(values["--italy-map-regions-fill"], themeStyles.notturno.regions.fill);
  assert.ok(target.style.setProperty.mock.calls.length > 0);
});

/** Verifies applying an unknown theme fails explicitly rather than silently leaving stale styling. */
test("applyTheme rejects unknown theme identifiers", () => {
  assert.throws(
    () => applyTheme("unknown", { style: { setProperty() {} }, dataset: {} }),
    /Unknown Italy Map theme: unknown/,
  );
});

test("built-in themes export independent interface palettes and all subdivision borders", () => {
  for (const theme of Object.values(themeStyles)) {
    const tokens = themeToCssVariables(theme);
    assert.equal("country" in theme, false);
    assert.equal(Object.keys(tokens).some(key => key.startsWith("--italy-map-country-")), false);
    for (const key of ["surface", "accent", "text", "hoverText", "panel", "selection", "background", "border", "panelText"]) {
      const suffix = key.replace(/[A-Z]/g, letter => "-" + letter.toLowerCase());
      assert.ok(theme.uiColors[key]);
      assert.equal(tokens[`--italy-map-ui-colors-${suffix}`], theme.uiColors[key]);
    }
    for (const level of ["regions", "provinces", "comuni"]) {
      assert.equal(tokens[`--italy-map-${level}-border`], theme[level].border);
    }
  }
});
