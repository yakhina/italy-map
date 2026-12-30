import assert from "node:assert/strict";
import { regionBounds } from "../assets/generated/regionBounds.ts";
import { afterEach, beforeEach, describe, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  map: null,
  hits: {},
  provinces: null,
  communes: null,
  zoom: 4,
  projected: { x: 10, y: 10 },
  mapInstances: 0,
  failMapConstruction: false,
  observer: null,
  setError: null,
  requestSignals: [],
  loadRegionalProvinces: null,
  loadCommunesForProvince: null,
}));

vi.mock("maplibre-gl", () => {
  class FakeMap {
    constructor(options) {
      if (mocks.failMapConstruction) throw new Error("constructor failure");
      mocks.mapInstances += 1;
      this.options = options;
      this.handlers = new globalThis.Map();
      this.sources = new globalThis.Map();
      this.layers = new globalThis.Map();
      this.flyToCalls = [];
      this.fitBoundsCalls = [];
      this.setStyleCalls = [];
      this.controls = [];
      this.container = options.container;
      this.canvas = {
        style: {},
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      };
      this.getStyle = () => ({ sources: {} });
      this.getCenter = () => ({ distanceTo: () => 1 });
      this.getZoom = () => mocks.zoom;
      this.dragPan = handler();
      this.scrollZoom = handler();
      this.boxZoom = handler();
      this.dragRotate = handler();
      this.keyboard = handler();
      this.doubleClickZoom = handler();
      this.touchZoomRotate = handler();
      this.touchPitch = handler();
      mocks.map = this;
      queueMicrotask(() => this.fire("style.load"));
    }

    on(name, callback) {
      const callbacks = this.handlers.get(name) ?? new Set();
      callbacks.add(callback);
      this.handlers.set(name, callbacks);
      return this;
    }

    off(name, callback) {
      this.handlers.get(name)?.delete(callback);
      return this;
    }

    fire(name, event = {}) {
      for (const callback of Array.from(this.handlers.get(name) ?? [])) callback(event);
    }

    getCanvas() { return this.canvas; }
    getContainer() { return this.container; }
    getLayer(id) { return this.layers.get(id); }
    getSource(id) { return this.sources.get(id); }
    getStyle() { return { sources: {} }; }
    getCenter() { return { distanceTo: () => 1 }; }
    getZoom() { return mocks.zoom; }
    resize() {}
    project() { return mocks.projected; }
    cameraForBounds() { return { zoom: 5, center: { lng: 12, lat: 42 } }; }
    fitBounds(bounds, options) { this.fitBoundsCalls.push({ bounds, options }); }
    flyTo(options) { this.flyToCalls.push(options); }
    setStyle(style, options) {
      this.setStyleCalls.push({ style, options });
      if (!options.diff) {
        this.sources.clear();
        this.layers.clear();
      }
      queueMicrotask(() => this.fire("style.load"));
    }
    setPaintProperty(id, key, value) { (this.getLayer(id).paint ??= {})[key] = value; }
    setLayoutProperty(id, key, value) { (this.getLayer(id).layout ??= {})[key] = value; }

    addControl(control) { this.controls.push(control); }
    removeControl(control) { this.controls = this.controls.filter(item => item !== control); }
    remove() { this.removed = true; }

    addSource(id, spec) {
      const source = { data: spec.data, setData: vi.fn(function (data) { this.data = data; }) };
      this.sources.set(id, source);
    }

    removeLayer(id) { this.layers.delete(id); }
    addLayer(layer, before) {
      const entries = [...this.layers];
      const index = before ? entries.findIndex(([id]) => id === before) : entries.length;
      assert.ok(index >= 0);
      entries.splice(index, 0, [layer.id, layer]);
      this.layers = new Map(entries);
    }

    queryRenderedFeatures(_point, options) {
      return mocks.hits[options.layers[0]] ?? [];
    }
  }

  function handler() {
    return { enable: vi.fn(), disable: vi.fn() };
  }

  class FakeControl {
    constructor(options) { this.options = options; }
  }

  return {
    AttributionControl: FakeControl,
    LogoControl: FakeControl,
    LngLat: { convert: value => value },
    Map: FakeMap,
    setWorkerUrl: vi.fn(),
  };
});

vi.mock("../assets/limits_IT_regions.geojson?url", () => ({ default: "/regions.geojson" }));
vi.mock("../layers.ts", async importOriginal => {
  const layers = await importOriginal();
  return { ...layers, paintLayers: vi.fn(layers.paintLayers) };
});
vi.mock("../regionalProvinces.ts", () => ({
  loadRegionalProvinces: (...args) => mocks.loadRegionalProvinces(...args),
}));
vi.mock("../regionalCommunes.ts", () => ({
  loadCommunesForProvince: (...args) => mocks.loadCommunesForProvince(...args),
}));

const regionsData = {
  type: "FeatureCollection",
  features: [{
    type: "Feature",
    properties: { shapeID: "19", reg_istat_code: "19", reg_name: "Sicilia" },
    geometry: { type: "Polygon", coordinates: [[[12, 36], [15, 36], [15, 39], [12, 36]]] },
  }, {
    type: "Feature",
    properties: { shapeID: "12", reg_istat_code: "12", reg_name: "Lazio" },
    geometry: { type: "Polygon", coordinates: [[[11, 41], [13, 41], [13, 43], [11, 41]]] },
  }],
};
const provincesData = {
  type: "FeatureCollection",
  features: [{
    type: "Feature",
    id: "081",
    properties: {
      prov_istat_code: "081",
      prov_name: "Trapani",
      reg_istat_code: "19",
      shapeID: "081",
      shapeName: "Trapani",
      territoryId: "081",
    },
    geometry: { type: "Polygon", coordinates: [[[12, 37], [13, 37], [13, 38], [12, 37]]] },
  }],
};
const communesData = {
  type: "FeatureCollection",
  features: [{
    type: "Feature",
    id: "081001",
    properties: {
      com_istat_code: "081001",
      name: "Alcamo",
      prov_istat_code: "081",
      shapeID: "081001",
      shapeName: "Alcamo",
      territoryId: "081001",
    },
    geometry: { type: "Polygon", coordinates: [[[12, 37], [12.5, 37], [12.5, 37.5], [12, 37]]] },
  }],
};

let controller;

beforeEach(() => {
  vi.resetModules();
  mocks.map = null;
  mocks.hits = {};
  mocks.mapInstances = 0;
  mocks.failMapConstruction = false;
  mocks.observer = null;
  mocks.setError = vi.fn();
  mocks.requestSignals = [];
  mocks.provinces = provincesData;
  mocks.communes = communesData;
  mocks.zoom = 4;
  mocks.projected = { x: 10, y: 10 };
  mocks.loadRegionalProvinces = vi.fn(async () => mocks.provinces);
  mocks.loadCommunesForProvince = vi.fn(async () => mocks.communes);
  vi.stubGlobal("ResizeObserver", class {
    constructor(callback) {
      this.callback = callback;
      this.disconnect = vi.fn();
      mocks.observer = this;
    }
    observe() { this.observed = true; }
  });
  vi.stubGlobal("scheduler", { yield: vi.fn(async () => {}) });
  vi.stubGlobal("window", {
    matchMedia: () => ({ matches: false }),
    setTimeout: vi.fn(() => 123),
    clearTimeout: vi.fn(),
  });
  vi.stubGlobal("fetch", vi.fn(async (url, options = {}) => {
    mocks.requestSignals.push(options.signal);
    if (String(url).startsWith("https://api.protomaps.com/")) {
      return Response.json({ version: 8, sources: {}, layers: [] });
    }
    assert.equal(url, "/regions.geojson");
    return Response.json(regionsData);
  }));
});

afterEach(() => {
  controller?.dispose();
  controller = undefined;
  vi.unstubAllGlobals();
});

async function settle() {
  await new Promise(resolve => setTimeout(resolve, 0));
  await Promise.resolve();
}

async function mount(props = {}) {
  const { mountMap } = await import("../mapLifecycle.ts");
  const container = { clientWidth: 800, clientHeight: 600 };
  controller = mountMap(container, mocks.setError);
  controller.update({ regionSelection: true, ...props });
  await settle();
  assert.ok(mocks.map, "MapLibre map should be initialized with precomputed region bounds");
  await settle();
  return mocks.map;
}

// Resolve Protomaps after map construction, before the first simulated render.
async function mountWithLateStyle(props) {
  const original = fetch.getMockImplementation();
  let resolveStyle;
  const pending = new Promise(resolve => { resolveStyle = resolve; });
  fetch.mockImplementation((url, options) => String(url).startsWith("https:") ? pending : original(url, options));
  const map = await mount(props);
  resolveStyle(Response.json({ version: 8, sources: {}, layers: [] }));
  await settle();
  return map;
}

function hit(id, extra = {}) {
  return { properties: { territoryId: id, id, ...extra } };
}

function click(layerId, feature) {
  mocks.hits = feature ? { [layerId]: [feature] } : {};
  mocks.map.fire("click", { point: { x: 10, y: 10 } });
}

function clickWithHits(hits) {
  mocks.hits = Object.fromEntries(Object.entries(hits).map(([layerId, feature]) => [layerId, [feature]]));
  mocks.map.fire("click", { point: { x: 10, y: 10 } });
}

describe("map selection hierarchy", () => {
  test("selects and clears a region through map clicks", async () => {
    const onRegionSelect = vi.fn();
    await mount({ onRegionSelect });

    click("regions-fill", hit("19"));
    await settle();
    assert.deepEqual(onRegionSelect.mock.calls, [["19"]]);
    assert.deepEqual(mocks.loadRegionalProvinces.mock.calls, [["19"]]);

    click("", null);
    assert.deepEqual(onRegionSelect.mock.calls, [["19"], [null]]);
  });

  test("selects and toggles provinces and comuni only within the selected hierarchy", async () => {
    const onTerritoriesChange = vi.fn();
    const map = await mount({ onTerritoriesChange });

    click("regions-fill", hit("19"));
    await settle();
    click("provinces-fill", hit("081"));
    await settle();
    assert.deepEqual(onTerritoriesChange.mock.calls[0], [[
      { level: "provinces", id: "081", label: "Trapani", code: "081" },
    ], { level: "provinces", id: "081", label: "Trapani", code: "081" }]);
    assert.deepEqual(mocks.loadCommunesForProvince.mock.calls, [["19", "081"]]);

    click("comuni-fill", hit("081001"));
    assert.deepEqual(onTerritoriesChange.mock.calls[1][0], [
      { level: "provinces", id: "081", label: "Trapani", code: "081" },
      { level: "comuni", id: "081001", label: "Alcamo", code: "081001" },
    ]);

    click("comuni-fill", hit("081001"));
    assert.deepEqual(onTerritoriesChange.mock.calls[2], [[], {
      level: "comuni", id: "081001", label: "Alcamo", code: "081001",
    }]);
    assert.equal(map.flyToCalls.at(-1).zoom, 6.7);
    assert.equal(map.fitBoundsCalls.length, 0);

    click("provinces-fill", hit("081"));
    await settle();
    click("comuni-fill", hit("081001"));
    click("provinces-fill", hit("081"));
    assert.deepEqual(onTerritoriesChange.mock.calls.at(-1), [[], { level: "provinces", id: "081", label: "Trapani", code: "081" }]);
  });

  test("requires a parent before programmatically selecting a province or comune", async () => {
    await mount();

    assert.throws(
      () => controller.selectTerritory({ level: "provinces", id: "081" }),
      /Select a region before selecting one of its provinces/,
    );
    assert.throws(
      () => controller.selectTerritory({ level: "comuni", id: "081001" }),
      /Select a region and province before selecting one of its comuni/,
    );

    controller.selectTerritory({ level: "regions", id: "19" });
    controller.selectTerritory({ level: "provinces", id: "081" });
    controller.selectTerritory({ level: "comuni", id: "081001" });
  });

  test("regionSelection=false disables territory picking but preserves point picking", async () => {
    const onRegionSelect = vi.fn();
    const onPointSelect = vi.fn();
    await mount({
      regionSelection: false,
      points: [{ id: "station-1", coordinates: [13, 38] }],
      onRegionSelect,
      onPointSelect,
    });

    click("regions-fill", hit("19"));
    assert.equal(onRegionSelect.mock.calls.length, 0);
    click("points-hit", hit("station-1"));
    assert.deepEqual(onPointSelect.mock.calls, [["station-1"]]);
  });

  test("clicking a point clears the internal territory selection and notifies the parent", async () => {
    const onRegionSelect = vi.fn();
    const onPointSelect = vi.fn();
    await mount({
      points: [{ id: "station-1", coordinates: [13, 38] }],
      onRegionSelect,
      onPointSelect,
    });

    click("regions-fill", hit("19"));
    await settle();
    click("provinces-fill", hit("081"));
    await settle();
    click("points-hit", hit("station-1"));

    assert.deepEqual(onRegionSelect.mock.calls, [["19"], [null]]);
    assert.deepEqual(onPointSelect.mock.calls, [["station-1"]]);
  });

  test("preserves the legacy controlled selection callbacks when regionSelection is omitted", async () => {
    const onRegionSelect = vi.fn();
    const onTerritoriesChange = vi.fn();
    const map = await mount({ regionSelection: undefined, onRegionSelect, onTerritoriesChange });

    click("regions-fill", hit("19"));
    assert.deepEqual(onRegionSelect.mock.calls, [["19"]]);
    assert.equal(mocks.loadRegionalProvinces.mock.calls.length, 0);

    controller.update({ regionSelection: undefined, selectedRegionId: "19", onRegionSelect, onTerritoriesChange });
    await settle();
    click("provinces-fill", hit("081"));
    assert.equal(onTerritoriesChange.mock.calls.length, 1);
    assert.deepEqual(onTerritoriesChange.mock.calls[0][0], [
      { level: "provinces", id: "081", label: "Trapani", code: "081" },
    ]);
    assert.equal(map, mocks.map);
  });
});

describe("camera navigation", () => {
  test("uses the default region, province, commune, and point zoom constants", async () => {
    const map = await mount({ points: [{ id: "station-1", coordinates: [13, 38] }] });

    click("regions-fill", hit("19"));
    assert.equal(map.flyToCalls.at(-1).zoom, 6.7);
    await settle();
    click("provinces-fill", hit("081"));
    await settle();
    assert.equal(map.flyToCalls.at(-1).zoom, 8);
    click("comuni-fill", hit("081001"));
    assert.equal(map.flyToCalls.at(-1).zoom, 10);
    click("points-hit", hit("station-1"));
    assert.equal(map.flyToCalls.at(-1).zoom, 10);
  });

  test("uses the configured region, province, and commune zooms and geometry centers", async () => {
    const map = await mount({
      regionSelectionZoom: 7.25,
      provinceSelectionZoom: 8.5,
      communeViewZoom: 10.5,
    });

    click("regions-fill", hit("19"));
    assert.deepEqual(map.flyToCalls.at(-1), {
      center: [13.5, 37.5],
      zoom: 7.25,
      duration: 650,
    });

    await settle();
    click("provinces-fill", hit("081"));
    await settle();
    assert.deepEqual(map.flyToCalls.at(-1), {
      center: [12.5, 37.5],
      zoom: 8.5,
      duration: 650,
    });

    click("comuni-fill", hit("081001"));
    assert.deepEqual(map.flyToCalls.at(-1), {
      center: [12.25, 37.25],
      zoom: 10.5,
      duration: 650,
    });
  });

  test("uses default and overridden point minimum zooms with a basemap", async () => {
    const map = await mount({
      styles: { basemap: "dark", protomapsApiKey: "test-key" },
      points: [
        { id: "station-1", coordinates: [13, 38] },
        { id: "station-2", coordinates: [14, 39] },
      ],
    });

    click("points-hit", hit("station-1"));
    assert.deepEqual(map.flyToCalls.at(-1), {
      center: [13, 38],
      zoom: 12,
      duration: 650,
    });

    controller.update({
      regionSelection: true,
      styles: { basemap: "dark", protomapsApiKey: "test-key" },
      points: [
        { id: "station-1", coordinates: [13, 38] },
        { id: "station-2", coordinates: [14, 39] },
      ],
      pointSelectionMinZoom: 15,
    });
    click("points-hit", hit("station-2"));
    assert.equal(map.flyToCalls.at(-1).zoom, 15);

    mocks.zoom = 18;
    click("points-hit", hit("station-1"));
    assert.equal(map.flyToCalls.at(-1).zoom, 18);
  });

  test("deduplicates repeated camera targets, refits after clearing, and navigates again after reselection", async () => {
    const map = await mount();

    click("regions-fill", hit("19"));
    click("regions-fill", hit("19"));
    assert.equal(map.flyToCalls.length, 1);

    click("", null);
    assert.equal(map.fitBoundsCalls.length, 1);
    assert.deepEqual(map.fitBoundsCalls[0].bounds, regionBounds);

    click("regions-fill", hit("19"));
    assert.equal(map.flyToCalls.length, 2);
  });

  test("clearing a region skips canvas resize but a container size change still resizes", async () => {
    const map = await mount();
    const resize = vi.spyOn(map, "resize");
    click("regions-fill", hit("19"));
    await settle();
    click("", null);
    assert.equal(resize.mock.calls.length, 0);
    assert.equal(map.fitBoundsCalls.length, 1);
    assert.equal(map.fitBoundsCalls[0].options.duration, 650);

    mocks.observer.callback([{ contentRect: { width: 800, height: 600 } }]);
    mocks.observer.callback([{ contentRect: { width: 900, height: 600 } }]);
    window.setTimeout.mock.calls.at(-1)[0]();
    assert.equal(resize.mock.calls.length, 1);
    assert.equal(map.fitBoundsCalls.length, 2);
  });

  test("autoNavigate=false suppresses both selection navigation and the clear-selection fit", async () => {
    const map = await mount({ autoNavigate: false });

    click("regions-fill", hit("19"));
    click("", null);

    assert.deepEqual(map.flyToCalls, []);
    assert.deepEqual(map.fitBoundsCalls, []);
  });

  test("fits Italy once when a controlled region is cleared after an outside click", async () => {
    const onRegionSelect = vi.fn();
    const padding = { top: 12, right: 24, bottom: 36, left: 48 };
    const props = { regionSelection: undefined, selectedRegionId: "19", countryBoundsPadding: padding, onRegionSelect };
    const map = await mount(props);

    click("", null);
    assert.deepEqual(onRegionSelect.mock.calls, [[null]]);
    assert.deepEqual(map.fitBoundsCalls, [{
      bounds: regionBounds,
      options: { padding, absolutePadding: true, duration: 650 },
    }]);

    controller.update({ ...props, selectedRegionId: null });
    assert.equal(map.fitBoundsCalls.length, 1);
    controller.update({ ...props, selectedRegionId: null });
    assert.equal(map.fitBoundsCalls.length, 1);
  });

  test("fits Italy on external clears only after the last selection is removed", async () => {
    const props = {
      regionSelection: undefined,
      selectedRegionId: "19",
      selectedTerritories: [{ level: "provinces", id: "081" }],
      selectedPointId: "station-1",
      points: [{ id: "station-1", coordinates: [13, 38] }],
      countryBoundsPadding: 20,
    };
    const map = await mount(props);
    controller.update({ ...props, selectedRegionId: null });
    controller.update({ ...props, selectedRegionId: null, selectedTerritories: [] });
    assert.equal(map.fitBoundsCalls.length, 0);

    controller.update({ ...props, selectedRegionId: null, selectedTerritories: [], selectedPointId: null });
    assert.deepEqual(map.fitBoundsCalls, [{
      bounds: regionBounds,
      options: { padding: 20, absolutePadding: true, duration: 650 },
    }]);
  });

  test("fits Italy when a controlled region or territory alone is cleared", async () => {
    const map = await mount({ regionSelection: undefined, selectedRegionId: "19" });
    controller.update({ regionSelection: undefined, selectedRegionId: null });
    assert.equal(map.fitBoundsCalls.length, 1);

    controller.update({ regionSelection: undefined, selectedTerritories: [{ level: "regions", id: "19" }] });
    controller.update({ regionSelection: undefined, selectedTerritories: [] });
    assert.equal(map.fitBoundsCalls.length, 2);
  });

  test("does not fit Italy when switching regions or selecting a point from a region", async () => {
    const points = [{ id: "station-1", coordinates: [13, 38] }];
    const map = await mount({ points });
    click("regions-fill", hit("19"));
    click("regions-fill", hit("12"));
    assert.equal(map.fitBoundsCalls.length, 0);
    assert.equal(map.flyToCalls.length, 2);

    click("points-hit", hit("station-1"));
    assert.equal(map.fitBoundsCalls.length, 0);
    assert.deepEqual(map.flyToCalls.at(-1), { center: [13, 38], zoom: 10, duration: 650 });

    controller.update({ regionSelection: true, points, selectedPointId: "station-1" });
    controller.update({ regionSelection: true, points, selectedPointId: null });
    assert.equal(map.fitBoundsCalls.length, 1);
  });

  test("does not fit on external clear when autoNavigate is disabled", async () => {
    const map = await mount({ regionSelection: undefined, selectedRegionId: "19", autoNavigate: false });
    controller.update({ regionSelection: undefined, selectedRegionId: null, autoNavigate: false });
    controller.update({ regionSelection: undefined, selectedPointId: "station-1", autoNavigate: false });
    controller.update({ regionSelection: undefined, selectedPointId: null, autoNavigate: false });
    assert.deepEqual(map.fitBoundsCalls, []);
  });
});

describe("map events and geography callbacks", () => {
  test("gives point hits priority over overlapping region hits", async () => {
    const onRegionSelect = vi.fn();
    const onPointSelect = vi.fn();
    await mount({
      points: [{ id: "station-1", coordinates: [13, 38] }],
      onRegionSelect,
      onPointSelect,
    });

    clickWithHits({
      "points-hit": hit("station-1"),
      "regions-fill": hit("19"),
    });

    assert.deepEqual(onPointSelect.mock.calls, [["station-1"]]);
    assert.equal(onRegionSelect.mock.calls.length, 0);
    assert.equal(mocks.loadRegionalProvinces.mock.calls.length, 0);
  });

  test("gives commune hits priority over the containing province", async () => {
    const onTerritoriesChange = vi.fn();
    await mount({ onTerritoriesChange });

    click("regions-fill", hit("19"));
    await settle();
    click("provinces-fill", hit("081"));
    await settle();
    clickWithHits({
      "provinces-fill": hit("081"),
      "comuni-fill": hit("081001"),
    });

    assert.deepEqual(onTerritoriesChange.mock.calls.at(-1), [[
      { level: "provinces", id: "081", label: "Trapani", code: "081" },
      { level: "comuni", id: "081001", label: "Alcamo", code: "081001" },
    ], { level: "comuni", id: "081001", label: "Alcamo", code: "081001" }]);
  });

  test("emits each loaded territory level and deduplicates visible-point updates", async () => {
    const onTerritoriesLoad = vi.fn();
    const onVisiblePointsChange = vi.fn();
    await mount({
      points: [
        { id: "station-b", coordinates: [13, 38] },
        { id: "station-a", coordinates: [12, 38] },
      ],
      onTerritoriesLoad,
      onVisiblePointsChange,
    });

    assert.deepEqual(onTerritoriesLoad.mock.calls.map(([level]) => level).sort(), ["country", "regions"]);
    assert.deepEqual(onVisiblePointsChange.mock.calls, [[ ["station-a", "station-b"] ]]);

    mocks.map.fire("moveend");
    assert.equal(onVisiblePointsChange.mock.calls.length, 1);
    mocks.projected = { x: 900, y: 10 };
    mocks.map.fire("moveend");
    assert.deepEqual(onVisiblePointsChange.mock.calls.at(-1), [[]]);
    mocks.projected = { x: 10, y: 10 };
    mocks.map.fire("resize");
    assert.deepEqual(onVisiblePointsChange.mock.calls.at(-1), [["station-a", "station-b"]]);

    click("regions-fill", hit("19"));
    await settle();
    click("provinces-fill", hit("081"));
    await settle();
    assert.deepEqual(onTerritoriesLoad.mock.calls.map(([level]) => level).sort(), [
      "comuni", "country", "provinces", "regions",
    ]);
    const provinceLoad = onTerritoriesLoad.mock.calls.find(([level]) => level === "provinces");
    const communeLoad = onTerritoriesLoad.mock.calls.find(([level]) => level === "comuni");
    assert.deepEqual(provinceLoad[1], [{ level: "provinces", id: "081", label: "Trapani", code: "081" }]);
    assert.deepEqual(communeLoad[1], [{ level: "comuni", id: "081001", label: "Alcamo", code: "081001" }]);

    const loadCallCount = onTerritoriesLoad.mock.calls.length;
    controller.update({
      regionSelection: true,
      points: [
        { id: "station-b", coordinates: [13, 38] },
        { id: "station-a", coordinates: [12, 38] },
      ],
      onTerritoriesLoad,
      onVisiblePointsChange,
    });
    await settle();
    assert.equal(onTerritoriesLoad.mock.calls.length, loadCallCount);
    assert.equal(onVisiblePointsChange.mock.calls.length, 3);
  });

  test("waits for regions, requests only regions and shares one source across both fills", async () => {
    const { mountMap } = await import("../mapLifecycle.ts");
    const onTerritoriesLoad = vi.fn();
    controller = mountMap({ clientWidth: 800, clientHeight: 600 }, mocks.setError);
    controller.update({ onTerritoriesLoad });
    assert.equal(mocks.map, null);
    await settle();
    const map = mocks.map;
    assert.deepEqual(map.options.bounds, regionBounds);
    assert.equal(map.options.maplibreLogo, false);
    assert.deepEqual(fetch.mock.calls.map(([url]) => url), ["/regions.geojson"]);
    await settle();
    assert.equal(map.getSource("country"), undefined);
    assert.equal(map.getLayer("country-fill").paint["fill-antialias"], false);
    for (const id of ["country-fill", "regions-fill", "regions-border"]) {
      assert.equal(map.getLayer(id).source, "regions");
    }
    const ids = [...map.layers.keys()];
    assert.ok(ids.indexOf("country-fill") < ids.indexOf("regions-fill"));
    assert.deepEqual(onTerritoriesLoad.mock.calls[0], ["country", [
      { level: "country", id: "42024856B85240378613663", label: "Nord-Ovest" },
    ]]);
  });

  test("starts both requests in parallel and renders without waiting for Protomaps", async () => {
    const { mountMap } = await import("../mapLifecycle.ts");
    let finish;
    const pending = new Promise(resolve => { finish = resolve; });
    const original = fetch.getMockImplementation();
    fetch.mockImplementation((url, options) => String(url).startsWith("https:") ? pending : original(url, options));
    controller = mountMap({ clientWidth: 800, clientHeight: 600 }, mocks.setError);
    controller.update({ styles: { basemap: "dark", protomapsApiKey: "test-key" } });
    assert.equal(fetch.mock.calls.length, 2);
    await settle();
    const map = mocks.map;
    assert.ok(map.getLayer("regions-fill"));
    map.isSourceLoaded = () => true;
    map.fire("render");
    assert.equal(map.setStyleCalls.length, 0);
    finish(Response.json({ version: 8, sources: {}, layers: [] }));
    await settle();
    assert.equal(map.setStyleCalls.length, 1);
    assert.equal(fetch.mock.calls.length, 2);
  });

  test("inserts late regions in the same order as an initial full restore", async () => {
    const { restoreLayers } = await import("../layers.ts");
    const map = await mount();
    const expected = [...map.layers.keys()];
    map.layers.clear();
    map.sources.clear();
    const empty = { type: "FeatureCollection", features: [] };
    const geography = { provinces: empty, comuni: empty };
    restoreLayers(map, geography, []);
    assert.equal(map.getLayer("regions-fill"), undefined);
    restoreLayers(map, { ...geography, regions: regionsData }, []);
    assert.deepEqual([...map.layers.keys()], expected);
    for (const source of map.sources.values()) assert.equal(source.setData.mock.calls.length, 0);
  });

  test("updates only changed geography and clears each selection source once", async () => {
    const map = await mount();
    const calls = id => map.getSource(id).setData.mock.calls.length;
    click("regions-fill", hit("19"));
    await settle();
    assert.equal(calls("comuni"), 0);
    click("provinces-fill", hit("081"));
    await settle();
    for (const id of ["provinces", "province-label-points", "comuni"]) assert.equal(calls(id), 1);
    click("", null);
    for (const id of ["provinces", "province-label-points", "comuni"]) {
      assert.equal(calls(id), 2);
      assert.equal(map.getSource(id).data.features.length, 0);
    }
    assert.equal(calls("region-label-points"), 0);
  });

  test("keeps unchanged points across style diffs and initializes replacement sources", async () => {
    const styles = { basemap: "dark", protomapsApiKey: "test-key" };
    const points = [{ id: "station", coordinates: [12, 42] }];
    const map = await mountWithLateStyle({ styles, points });
    const source = map.getSource("points");
    map.isSourceLoaded = () => true;
    map.fire("render");
    await settle();
    assert.equal(map.getSource("points"), source);
    assert.equal([...map.layers.keys()][0], "italy-map-basemap-cover");
    controller.update({ regionSelection: true, styles, points: structuredClone(points) });
    for (const item of map.sources.values()) assert.equal(item.setData.mock.calls.length, 0);
    points[0].coordinates[0] = 13;
    controller.update({ regionSelection: true, styles, points });
    assert.equal(source.setData.mock.calls.length, 1);
    controller.update({ regionSelection: true, styles: { ...styles, basemap: "light" }, points });
    await settle();
    const replacement = map.getSource("points");
    assert.notEqual(replacement, source);
    assert.equal(replacement.data.features[0].geometry.coordinates[0], 13);
    assert.equal(replacement.setData.mock.calls.length, 0);
    assert.equal([...map.layers.keys()][0], "italy-map-basemap-cover");
  });

  test("paints once per style load, including the deferred basemap and theme switches", async () => {
    const { paintLayers } = await import("../layers.ts");
    paintLayers.mockClear();
    const map = await mountWithLateStyle({ styles: { basemap: "dark", protomapsApiKey: "test-key" } });
    assert.equal(paintLayers.mock.calls.length, 1);
    map.isSourceLoaded = () => true;
    map.fire("render");
    await settle();
    assert.equal(paintLayers.mock.calls.length, 2);
    controller.update({ styles: { basemap: "light", protomapsApiKey: "test-key" } });
    await settle();
    assert.equal(paintLayers.mock.calls.length, 3);
  });

  test("applies the prefetched Protomaps style after a regions frame and keeps current overlays above it", async () => {
    const map = await mountWithLateStyle({ styles: { basemap: "dark", protomapsApiKey: "test-key" } });
    assert.equal(typeof map.options.style, "object");
    map.isSourceLoaded = () => false;
    map.fire("render");
    assert.equal(map.setStyleCalls.length, 0);
    click("regions-fill", hit("19"));
    await settle();
    const flights = map.flyToCalls.length;
    map.isSourceLoaded = id => id === "regions";
    map.fire("render");
    map.fire("render");
    await settle();
    assert.equal(map.setStyleCalls.length, 1);
    const { style, options } = map.setStyleCalls[0];
    assert.equal(style.version, 8);
    assert.equal(fetch.mock.calls.filter(([url]) => /styles\/v5\/dark\//.test(url)).length, 1);
    assert.equal(options.diff, true);
    const merged = options.transformStyle(
      { sources: { regions: {} }, layers: [{ id: "map-background" }, { id: "regions-fill" }] },
      { sources: { basemap: {} }, layers: [{ id: "roads" }] },
    );
    assert.deepEqual(merged.layers.map(layer => layer.id), ["roads", "regions-fill"]);
    assert.deepEqual(Object.keys(merged.sources), ["basemap", "regions"]);
    assert.equal(map.flyToCalls.length, flights);
    assert.equal(mocks.loadRegionalProvinces.mock.calls.length, 1);
  });

  test("reveals the basemap from the custom background without fading territories", async () => {
    const map = await mount({ styles: {
      basemap: "dark", protomapsApiKey: "test-key",
      background: { color: "#123456", opacity: 0 }, country: { fill: "#abcdef" },
    } });
    assert.equal(map.canvas.style.backgroundColor, "#123456");
    map.isSourceLoaded = () => true;
    map.fire("render");
    await settle();
    const id = "italy-map-basemap-cover";
    const cover = map.getLayer(id);
    assert.equal(cover.paint["background-color"], "#123456");
    assert.equal(cover.paint["background-opacity"], 1);
    assert.equal(cover.paint["background-opacity-transition"].duration, 200);
    const paint = vi.spyOn(map, "setPaintProperty");
    map.fire("idle");
    assert.deepEqual(paint.mock.calls, [[id, "background-opacity", 0]]);
    map.fire("idle");
    assert.equal(map.getLayer(id), undefined);
    assert.ok(map.getLayer("regions-fill"));
  });

  test("restores overlay layers when the basemap style changes", async () => {
    const map = await mount({ styles: { basemap: "dark", protomapsApiKey: "test-key" } });
    assert.ok(map.getLayer("regions-fill"));

    controller.update({ styles: { basemap: "light", protomapsApiKey: "test-key" } });
    await settle();

    assert.equal(map.setStyleCalls.length, 1);
    assert.equal(map.setStyleCalls[0].options.diff, false);
    assert.ok(map.getLayer("regions-fill"));
    assert.ok(map.getLayer("points-hit"));
    assert.ok(map.getSource("regions"));
  });
});

describe("map lifecycle and imperative API", () => {
  test("updates props and programmatic selection without recreating the map", async () => {
    const onRegionSelect = vi.fn();
    const onTerritoriesChange = vi.fn();
    const map = await mount({ onRegionSelect, onTerritoriesChange });

    controller.update({
      regionSelection: true,
      styles: { regions: { fill: "#123456" } },
      points: [{ id: "station-1", coordinates: [13, 38] }],
      onRegionSelect,
      onTerritoriesChange,
    });
    controller.selectTerritory({ level: "regions", id: "19" });
    controller.selectTerritory({ level: "provinces", id: "081" });
    controller.selectTerritory({ level: "comuni", id: "081001" });
    controller.selectTerritory(null);

    assert.equal(mocks.mapInstances, 1);
    assert.equal(mocks.map, map);
    assert.equal(map.removed, undefined);
    assert.deepEqual(onRegionSelect.mock.calls, [["19"], [null]]);
    assert.deepEqual(onTerritoriesChange.mock.calls.map(([, toggled]) => toggled.level), ["provinces", "comuni"]);
  });

  test("surfaces map resource, configuration, and geography load errors", async () => {
    const map = await mount();
    map.fire("error", { error: new Error("tile failure") });
    assert.equal(mocks.setError.mock.calls.at(-1)[0], "MapLibre could not load a map resource.");

    controller.update({ regionSelection: true, styles: { basemap: "dark" } });
    assert.match(mocks.setError.mock.calls.at(-1)[0], /Protomaps API key is required/);
  });

  test("reports a map-construction failure through the supplied error callback", async () => {
    mocks.failMapConstruction = true;

    await assert.rejects(mount(), /MapLibre map should be initialized/);

    assert.equal(mocks.mapInstances, 0);
    assert.equal(mocks.setError.mock.calls.at(-1)[0], "Unable to initialize the map.");
  });

  test("reports a regions failure and still applies the basemap", async () => {
    const original = fetch.getMockImplementation();
    fetch.mockImplementation((url, options) => url === "/regions.geojson"
      ? Promise.resolve(new Response("error", { status: 503 })) : original(url, options));
    const map = await mount({ styles: { basemap: "dark", protomapsApiKey: "test" } });
    map.fire("render");
    await settle();
    assert.equal(map.setStyleCalls.length, 1);
    assert.equal(map.getSource("country"), undefined);
    assert.match(mocks.setError.mock.calls.at(-1)[0], /Unable to load regions: HTTP 503/);
  });

  test("disposes the map, listeners, observer, debounce timer, and pending geography requests", async () => {
    const map = await mount();
    const observer = mocks.observer;
    observer.callback([{ contentRect: { width: 800, height: 600 } }]);
    observer.callback([{ contentRect: { width: 801, height: 600 } }]);

    controller.dispose();
    controller = undefined;

    assert.equal(map.removed, true);
    assert.ok([...map.handlers.values()].every(callbacks => callbacks.size === 0));
    assert.equal(map.canvas.removeEventListener.mock.calls.length, 1);
    assert.equal(observer.disconnect.mock.calls.length, 1);
    assert.deepEqual(window.clearTimeout.mock.calls, [[123]]);
    assert.equal(mocks.requestSignals.length, 1);
    assert.ok(mocks.requestSignals.every(signal => signal.aborted));
  });

  test("ignores a geography load that resolves after the map controller is disposed", async () => {
    let resolveProvinces;
    mocks.loadRegionalProvinces = vi.fn(() => new Promise(resolve => { resolveProvinces = resolve; }));
    const onTerritoriesLoad = vi.fn();
    await mount({ onTerritoriesLoad });

    click("regions-fill", hit("19"));
    assert.equal(mocks.loadRegionalProvinces.mock.calls.length, 1);
    controller.dispose();
    controller = undefined;
    resolveProvinces(provincesData);
    await settle();

    assert.equal(onTerritoriesLoad.mock.calls.some(([level]) => level === "provinces"), false);
  });
});

describe("controller update behavior", () => {
  test("uses the latest props while regions are pending", async () => {
    const regions = Promise.withResolvers();
    fetch.mockReturnValue(regions.promise);
    const { mountMap } = await import("../mapLifecycle.ts");
    controller = mountMap({ clientWidth: 800, clientHeight: 600 }, mocks.setError);
    const old = vi.fn();
    const latest = vi.fn();
    controller.update({ onTerritoriesLoad: old });
    controller.update({ countryBoundsPadding: 17, onTerritoriesLoad: latest });
    await settle();
    assert.equal(mocks.map, null);
    controller.update({ countryBoundsPadding: 17, onTerritoriesLoad: latest, styles: { regions: { fill: "#112233" } } });
    regions.resolve(Response.json(regionsData));
    await settle();
    assert.deepEqual(mocks.map.options.bounds, regionBounds);
    assert.equal(mocks.map.options.fitBoundsOptions.padding, 17);
    assert.equal(mocks.map.getLayer("regions-fill").paint["fill-color"].at(-1), "#112233");
    assert.deepEqual(latest.mock.calls.map(([level]) => level), ["country", "regions"]);
    assert.equal(old.mock.calls.length, 0);
  });

  test("preserves internal selection and replaces callbacks while provinces load", async () => {
    const pending = Promise.withResolvers();
    mocks.loadRegionalProvinces.mockReturnValue(pending.promise);
    const old = vi.fn();
    const latest = vi.fn();
    const selected = vi.fn();
    const map = await mount({ onTerritoriesLoad: old });
    click("regions-fill", hit("19"));
    controller.update({ regionSelection: true, onTerritoriesLoad: latest, onRegionSelect: selected });
    pending.resolve(provincesData);
    await settle();
    assert.equal(latest.mock.calls[0][0], "provinces");
    assert.equal(map.getLayer("regions-labels").layout.visibility, "none");
    click();
    assert.deepEqual(selected.mock.calls, [[null]]);
  });

  test("ignores stale provinces after switching regions and stale comuni after clearing", async () => {
    const provinces = Promise.withResolvers();
    const comuni = Promise.withResolvers();
    mocks.loadRegionalProvinces.mockReturnValueOnce(provinces.promise).mockResolvedValueOnce({ type: "FeatureCollection", features: [] });
    mocks.loadCommunesForProvince.mockReturnValueOnce(comuni.promise);
    const map = await mount();
    click("regions-fill", hit("19"));
    click("regions-fill", hit("12"));
    await settle();
    provinces.resolve(provincesData);
    await settle();
    assert.equal(map.getSource("provinces").data.features.length, 0);
    click("regions-fill", hit("19"));
    await settle();
    click("provinces-fill", hit("081"));
    assert.equal(mocks.loadCommunesForProvince.mock.calls.length, 1);
    controller.selectTerritory(null);
    comuni.resolve(communesData);
    await settle();
    assert.equal(map.getSource("comuni").data.features.length, 0);
  });

  test("applies nested styles, keeps hover through repaint and clears it on leave", async () => {
    const map = await mount();
    mocks.hits = { "regions-fill": [hit("19")] };
    map.fire("mousemove", { point: { x: 1, y: 1 } });
    controller.update({ regionSelection: true, styles: {
      regions: { territoryLabels: { font: "Example", textColor: "#abc" }, borderDashArray: [3, 5], borderStyle: "dashed" },
      country: { fillOpacity: 0.4 }, points: { radius: 11 },
    } });
    const label = map.getLayer("regions-labels");
    assert.deepEqual(label.layout["text-font"], ["Example"]);
    assert.equal(label.paint["text-color"][1][2], "19");
    assert.equal(label.paint["text-color"].at(-1), "#abc");
    assert.equal(map.getLayer("country-fill").paint["fill-opacity"], 0.4);
    assert.equal(map.getLayer("country-border"), undefined);
    assert.deepEqual(map.getLayer("regions-border").paint["line-dasharray"], [3, 5]);
    assert.equal(map.getLayer("points-visible").paint["circle-radius"], 11);
    map.canvas.addEventListener.mock.calls.find(([name]) => name === "mouseleave")[1]();
    assert.equal(label.paint["text-color"][1][2], "");
  });

  test("toggles interaction, attribution and padding independently", async () => {
    const map = await mount();
    controller.update({ interactive: false });
    assert.ok(map.dragPan.disable.mock.calls.length);
    map.dragPan.enable.mockClear();
    controller.update({ interactive: true, styles: { attributionCompact: true }, countryBoundsPadding: 31 });
    assert.ok(map.dragPan.enable.mock.calls.length);
    assert.equal(map.controls[0].options.compact, true);
    assert.equal(map.fitBoundsCalls.at(-1).options.padding, 31);
    assert.equal(map.options.maplibreLogo, false);
  });

  test("updates point data and visibility on movement, resize, removal and resubscription", async () => {
    const visible = vi.fn();
    const map = await mount({ onVisiblePointsChange: visible });
    const points = [{ id: "p", coordinates: [12, 41] }];
    controller.update({ points, onVisiblePointsChange: visible });
    controller.update({ points: [{ ...points[0], coordinates: [13, 42] }], onVisiblePointsChange: visible });
    assert.deepEqual(map.getSource("points").data.features[0].geometry.coordinates, [13, 42]);
    mocks.projected = { x: 900, y: 20 };
    map.fire("moveend");
    map.container.clientWidth = 1000;
    map.fire("resize");
    controller.update({ points });
    controller.update({ points, onVisiblePointsChange: visible });
    controller.update({ points: [], onVisiblePointsChange: visible });
    assert.deepEqual(visible.mock.calls.map(([ids]) => ids), [[], ["p"], [], ["p"], ["p"], []]);
  });

  test("restores selected geometry and latest paint during a basemap change", async () => {
    const pending = Promise.withResolvers();
    mocks.loadRegionalProvinces.mockReturnValueOnce(pending.promise);
    const map = await mount();
    click("regions-fill", hit("19"));
    const styles = { basemap: "dark", protomapsApiKey: "test" };
    controller.update({ regionSelection: true, styles });
    controller.update({ regionSelection: true, styles: { ...styles, country: { fill: "#123456" } } });
    pending.resolve(provincesData);
    await settle();
    assert.equal(map.getSource("provinces").data.features.length, 1);
    assert.equal(map.getLayer("country-fill").paint["fill-color"], "#123456");
    assert.equal(map.getLayer("regions-labels").layout.visibility, "none");
    assert.ok(map.controls[0].options.customAttribution.some(value => value.includes("OpenStreetMap")));
  });
});

describe("isolated prop updates", () => {
  const initial = {
    regionSelection: true,
    styles: { basemap: "dark", protomapsApiKey: "test", regions: { borderDashArray: [3, 5] } },
    points: [{ id: "p", coordinates: [12, 41] }],
    onVisiblePointsChange: vi.fn(),
  };

  for (const [name, patch, allowed] of [
    ["equivalent objects", {}, []],
    ["callback replacement", { onRegionSelect: vi.fn(), onVisiblePointsChange: vi.fn() }, []],
    ["interaction", { interactive: false }, ["disable"]],
    ["attribution", { styles: { ...initial.styles, attributionCompact: true } }, ["addControl", "removeControl", "getStyle"]],
    ["padding", { countryBoundsPadding: 20 }, ["fitBounds", "resize"]],
    ["point coordinates", { points: [{ id: "p", coordinates: [13, 42] }] }, ["setData", "project"]],
    ["region color", { styles: { ...initial.styles, regions: { ...initial.styles.regions, fill: "#123456" } } }, ["setPaintProperty", "setLayoutProperty"]],
  ]) {
    test(name, async () => {
      const map = await mount(initial);
      // Finish the initial reveal so padding does not trigger a zoom fade.
      map.fire("idle");
      map.fire("idle");
      mocks.zoom = 5;
      const spies = {};
      for (const method of ["getStyle", "setStyle", "addControl", "removeControl", "setPaintProperty",
        "setLayoutProperty", "fitBounds", "resize", "flyTo", "project"]) {
        spies[method] = vi.spyOn(map, method);
      }
      spies.setData = map.getSource("points").setData;
      spies.disable = map.dragPan.disable;
      spies.enable = map.dragPan.enable;
      vi.clearAllMocks();
      controller.update({
        ...initial,
        styles: structuredClone(initial.styles),
        points: structuredClone(initial.points),
        ...patch,
      });
      for (const [method, spy] of Object.entries(spies)) {
        assert.equal(spy.mock.calls.length > 0, allowed.includes(method), method);
      }
      for (const [id, source] of map.sources) {
        if (id !== "points") assert.equal(source.setData.mock.calls.length, 0, id);
      }
      assert.equal(mocks.loadRegionalProvinces.mock.calls.length, 0);
      assert.equal(mocks.loadCommunesForProvince.mock.calls.length, 0);
      if (patch.onRegionSelect) {
        click("regions-fill", hit("19"));
        assert.deepEqual(patch.onRegionSelect.mock.calls, [["19"]]);
      }
    });
  }

  test("detects edits to reused point coordinates, metadata and dash arrays", async () => {
    const points = structuredClone(initial.points);
    const styles = { regions: { borderStyle: "dashed", borderDashArray: [3, 5] } };
    const map = await mount({ styles, points });
    const source = map.getSource("points");
    points[0].coordinates[0] = 15;
    controller.update({ styles, points });
    assert.equal(source.data.features[0].geometry.coordinates[0], 15);
    points[0].label = "Updated";
    styles.regions.borderDashArray[0] = 7;
    const paint = vi.spyOn(map, "setPaintProperty");
    controller.update({ styles, points });
    assert.equal(source.data.features[0].properties.label, "Updated");
    assert.ok(paint.mock.calls.some(([id, key, value]) =>
      id === "regions-border" && key === "line-dasharray" && value[0] === 7));
  });

  test("recomputes the camera for changed zoom without repainting a controlled selection", async () => {
    const props = { regionSelection: undefined, selectedRegionId: "19", regionSelectionZoom: 7 };
    const map = await mount(props);
    const paint = vi.spyOn(map, "setPaintProperty");
    controller.update({ ...props, regionSelectionZoom: 8 });
    assert.equal(map.flyToCalls.at(-1).zoom, 8);
    assert.equal(paint.mock.calls.length, 0);
  });

  test("clears a hover when selection is disabled without changing the selected IDs", async () => {
    const map = await mount();
    mocks.hits = { "regions-fill": [hit("19")] };
    map.fire("mousemove", { point: { x: 1, y: 1 } });
    controller.update({ regionSelection: false });
    assert.equal(map.getLayer("regions-labels").paint["text-color"][1][2], "");
  });
});

test("cycles through all built-in themes with an active region and a mobile-sized viewport", async () => {
  const { themeStyles } = await import("../themes/theme.ts");
  const map = await mount();
  click("regions-fill", hit("19"));
  await settle();
  map.container.clientWidth = 390;
  map.container.clientHeight = 844;
  map.fire("resize");
  for (const styles of Object.values(themeStyles)) {
    controller.update({ regionSelection: true, styles: { ...styles, protomapsApiKey: "test" } });
    await settle();
    assert.equal(map.getLayer("country-fill").source, "regions");
    assert.equal(map.getLayer("country-fill").paint["fill-antialias"], false);
    assert.equal(map.getLayer("country-fill").paint["fill-opacity"], styles.country.fillOpacity);
    assert.equal(map.getLayer("regions-fill").paint["fill-opacity"], styles.regions.fillOpacity);
    assert.equal(map.getLayer("country-fill").paint["fill-color"], styles.country.fill);
    assert.equal(map.getLayer("regions-fill").paint["fill-color"].at(-1), styles.regions.fill);
    assert.equal(map.getLayer("regions-labels").layout.visibility, "none");
    assert.equal(map.getSource("provinces").data.features.length, 1);
    map.fire("idle");
    map.fire("idle");
  }
  assert.equal(mocks.mapInstances, 1);
  assert.equal(mocks.loadRegionalProvinces.mock.calls.length, 1);
});

test("detects each nested visual setting independently", async () => {
  const { styleChanges } = await import("../mapChanges.ts");
  const { resolveStyles } = await import("../styles.ts");
  const defaults = resolveStyles();
  const next = structuredClone(defaults);
  assert.equal(styleChanges(defaults, next).paint, false);
  function check(object, path) {
    for (const [key, value] of Object.entries(object)) {
      if (value && typeof value === "object") {
        check(value, path + "." + key);
        continue;
      }
      object[key] = typeof value === "number" ? value + 1 : typeof value === "boolean" ? !value : "changed";
      assert.equal(styleChanges(defaults, next).paint, true, path + "." + key);
      object[key] = value;
    }
  }
  for (const key of ["country", "regions", "provinces", "comuni", "background", "rendering", "points"]) {
    check(next[key], key);
  }
});

test("uses a fast basemap at construction and reveals it below both fills", async () => {
  const regions = Promise.withResolvers();
  fetch.mockImplementation(url => url === "/regions.geojson" ? regions.promise : Promise.resolve(Response.json({
    version: 8, sources: { tiles: { type: "vector", attribution: "Map data" } },
    layers: [{ id: "places", type: "symbol", layout: { "text-font": ["Noto Sans Medium"] } }],
  })));
  const { mountMap } = await import("../mapLifecycle.ts");
  controller = mountMap({ clientWidth: 800, clientHeight: 600 }, mocks.setError);
  controller.update({ styles: { basemap: "dark", protomapsApiKey: "test" } });
  await settle();
  assert.equal(fetch.mock.calls.length, 2);
  assert.equal(mocks.map, null);
  regions.resolve(Response.json(regionsData));
  await settle();
  const map = mocks.map;
  assert.equal(map.options.style.sources.tiles.attribution, "Map data");
  assert.deepEqual(map.options.style.layers[0].layout["text-font"], ["Noto Sans Regular"]);
  map.fire("render");
  assert.equal(map.setStyleCalls.length, 0);
  const ids = [...map.layers.keys()];
  const cover = "italy-map-basemap-cover";
  assert.ok(ids.includes(cover) && ids.indexOf(cover) < ids.indexOf("country-fill"));
  assert.ok(ids.indexOf("country-fill") < ids.indexOf("regions-fill"));
  assert.equal(map.getLayer(cover).paint["background-opacity-transition"].duration, 200);
  map.fire("idle");
  assert.equal(map.getLayer(cover).paint["background-opacity"], 0);
});

test("does not deliver country metadata or create layers after immediate disposal", async () => {
  const { mountMap } = await import("../mapLifecycle.ts");
  const onTerritoriesLoad = vi.fn();
  const instance = mountMap({ clientWidth: 800, clientHeight: 600 }, mocks.setError);
  instance.update({ onTerritoriesLoad });
  instance.dispose();
  await settle();
  assert.equal(onTerritoriesLoad.mock.calls.length, 0);
  assert.equal(mocks.mapInstances, 0);
});

test("waits for parsed regions and ignores a replaced basemap request during startup", async () => {
  const parsed = Promise.withResolvers();
  const stale = Promise.withResolvers();
  fetch.mockImplementation(url => url === "/regions.geojson"
    ? Promise.resolve({ ok: true, json: () => parsed.promise }) : stale.promise);
  const { mountMap } = await import("../mapLifecycle.ts");
  controller = mountMap({ clientWidth: 800, clientHeight: 600 }, mocks.setError);
  controller.update({ styles: { basemap: "dark", protomapsApiKey: "test" } });
  await settle();
  assert.equal(mocks.mapInstances, 0);
  controller.update({ styles: { basemap: "none", background: { color: "#123456" } } });
  assert.equal(fetch.mock.calls[1][1].signal.aborted, true);
  stale.resolve(Response.json({ version: 8, sources: {}, layers: [] }));
  await settle();
  assert.equal(mocks.mapInstances, 0);
  parsed.resolve(regionsData);
  await settle();
  assert.equal(mocks.mapInstances, 1);
  assert.equal(mocks.map.options.style.layers[0].paint["background-color"], "#123456");
  assert.equal(mocks.map.getLayer("italy-map-basemap-cover"), undefined);
  assert.equal(fetch.mock.calls.length, 2);
});

test("uses the latest props after yielding between region parsing and WebGL startup", async () => {
  const resume = Promise.withResolvers();
  scheduler.yield.mockReturnValue(resume.promise);
  const { mountMap } = await import("../mapLifecycle.ts");
  controller = mountMap({ clientWidth: 800, clientHeight: 600 }, mocks.setError);
  const latest = vi.fn();
  controller.update({ regionSelection: true });
  await settle();
  assert.equal(scheduler.yield.mock.calls.length, 1);
  controller.update({ countryBoundsPadding: 23, onTerritoriesLoad: latest });
  assert.equal(mocks.mapInstances, 0);
  resume.resolve();
  await settle();
  assert.equal(mocks.mapInstances, 1);
  assert.equal(mocks.map.options.fitBoundsOptions.padding, 23);
  assert.deepEqual(latest.mock.calls.map(([level]) => level), ["regions"]);
});

test("disposal during the startup yield prevents WebGL creation and region callbacks", async () => {
  const resume = Promise.withResolvers();
  scheduler.yield.mockReturnValue(resume.promise);
  const { mountMap } = await import("../mapLifecycle.ts");
  const instance = mountMap({ clientWidth: 800, clientHeight: 600 }, mocks.setError);
  const loaded = vi.fn();
  instance.update({ onTerritoriesLoad: loaded });
  await settle();
  assert.equal(scheduler.yield.mock.calls.length, 1);
  instance.dispose();
  resume.resolve();
  await settle();
  assert.equal(mocks.mapInstances, 0);
  assert.deepEqual(loaded.mock.calls.map(([level]) => level), ["country"]);
});

test("starts in a separate timer task when scheduler.yield is unavailable", async () => {
  vi.stubGlobal("scheduler", undefined);
  const { mountMap } = await import("../mapLifecycle.ts");
  controller = mountMap({ clientWidth: 800, clientHeight: 600 }, mocks.setError);
  controller.update({});
  await settle();
  assert.equal(mocks.mapInstances, 0);
  await settle();
  assert.equal(mocks.mapInstances, 1);
  assert.ok(mocks.map.getLayer("regions-fill"));
});
