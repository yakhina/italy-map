import assert from "node:assert/strict";
import { test } from "vitest";
import { createPropertyExpression, latest } from "@maplibre/maplibre-gl-style-spec";
import { latinBasemapLabels } from "../basemapLabels";

const ref = { type: "symbol", id: "shield", layout: { "text-field": ["get", "ref"] } };
const style = { version: 8, sources: {}, layers: [ref, ...["Regular", "Italic", "Medium"].map(weight => ({
  type: "symbol", id: weight, layout: {
    "text-font": ["Noto Sans " + weight],
    "text-field": ["format", ["get", "name:en"], {}, "\n", {}, ["get", "name"], {}],
  },
}))] };

function compile(layer) {
  const result = createPropertyExpression(layer.layout["text-field"], "text-field", latest.layout_symbol["text-field"]);
  assert.equal(result.result, "success", result.value?.[0]?.message);
  return properties => result.value.evaluate({zoom: 5}, {type: 1, properties}).toString();
}

test("replaces Italic with Regular, preserves Medium and leaves route numbers alone", () => {
  const { layers } = latinBasemapLabels(style, "en");
  assert.deepEqual(layers[0], ref);
  for (const layer of layers.slice(1)) {
    assert.deepEqual(layer.layout["text-font"], ["Noto Sans " + (layer.id === "Italic" ? "Regular" : layer.id)]);
    const label = compile(layer);
    assert.equal(label({name: "Cefalù"}), "Cefalù");
    assert.equal(label({name: "تونس", script: "Arabic", "name:en": "Tunis"}), "Tunis");
    assert.equal(label({name: "Београд", script: "Cyrillic", name2: "Beograd"}), "Beograd");
    assert.equal(label({name: "Αθήνα", script: "Greek"}), "");
    assert.equal(label({name: "Casablanca", name2: "ⵜⵉⴳⵎⵉ", script2: "Tifinagh"}), "Casablanca");
  }
});

test("prefers Italian and falls back to English", () => {
  const label = compile(latinBasemapLabels(style, "it").layers[1]);
  assert.equal(label({"name:it": "Atene", "name:en": "Athens"}), "Atene");
  assert.equal(label({"name:en": "Athens"}), "Athens");
});

test("reduces required font ranges on a multilingual sample", () => {
  const samples = [
    { name: "Cefalù", "name:en": "Cefalù" },
    { name: "Београд", script: "Cyrillic", "name:en": "Belgrade" },
    { name: "ⵜⵉⴳⵎⵉ", script: "Tifinagh", "name:en": "Tigmi" },
    { name: "تونس", script: "Arabic", "name:en": "Tunis" },
  ];
  function ranges(input) {
    const required = new Set();
    for (const layer of input.layers.slice(1)) {
      const label = compile(layer);
      for (const sample of layer.id === "Regular" ? samples : samples.slice(0, 1)) {
        for (const char of label(sample)) {
          required.add([layer.layout["text-font"][0], Math.floor(char.codePointAt(0) / 256) * 256].join(":"));
        }
      }
    }
    return [...required];
  }
  assert.equal(ranges(style).length, 6);
  assert.deepEqual(ranges(latinBasemapLabels(style, "en")), ["Noto Sans Regular:0", "Noto Sans Medium:0"]);
});
