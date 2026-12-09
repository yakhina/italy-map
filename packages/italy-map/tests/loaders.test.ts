import assert from "node:assert/strict";
import { beforeEach, describe, test, vi } from "vitest";

const featureCollection = (properties: Record<string, string>) => ({
  type: "FeatureCollection",
  features: [{
    type: "Feature",
    properties,
    geometry: { type: "Point", coordinates: [15, 37] },
  }],
});

const jsonResponse = (data: unknown, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "content-type": "application/geo+json" },
});

beforeEach(() => vi.resetModules());

describe("loadRegionalProvinces", () => {
  test("loads one region once for parallel calls and normalizes its features", async () => {
    const fetchMock = vi.fn(async () => jsonResponse(featureCollection({
      prov_istat_code: "081",
      prov_name: "Trapani",
      reg_istat_code: "19",
    })));
    vi.stubGlobal("fetch", fetchMock);
    const { loadRegionalProvinces } = await import("../regionalProvinces.ts");

    const [first, second] = await Promise.all([
      loadRegionalProvinces("19"),
      loadRegionalProvinces("19"),
    ]);

    assert.equal(fetchMock.mock.calls.length, 1);
    assert.equal(first.features[0].id, "081");
    assert.equal(first.features[0].properties?.shapeID, "081");
    assert.equal(first.features[0].properties?.shapeName, "Trapani");
    assert.deepEqual(second, first);
    assert.match(String(fetchMock.mock.calls[0][0]), /limits_R_19_provinces\.geojson/);
  });

  test("loads another region from its own asset", async () => {
    const fetchMock = vi.fn(async () => jsonResponse(featureCollection({
      prov_istat_code: "022",
      prov_name: "Trento",
      reg_istat_code: "4",
    })));
    vi.stubGlobal("fetch", fetchMock);
    const { loadRegionalProvinces } = await import("../regionalProvinces.ts");

    await loadRegionalProvinces("19");
    await loadRegionalProvinces("4");

    assert.equal(fetchMock.mock.calls.length, 2);
    assert.match(String(fetchMock.mock.calls[0][0]), /limits_R_19_provinces\.geojson/);
    assert.match(String(fetchMock.mock.calls[1][0]), /limits_R_4_provinces\.geojson/);
  });

  test("retries after a failed request instead of keeping a rejected promise cached", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ message: "temporary failure" }, 503))
      .mockResolvedValueOnce(jsonResponse(featureCollection({
        prov_istat_code: "081",
        prov_name: "Trapani",
        reg_istat_code: "19",
      })));
    vi.stubGlobal("fetch", fetchMock);
    const { loadRegionalProvinces } = await import("../regionalProvinces.ts");

    await assert.rejects(loadRegionalProvinces("19"), /HTTP 503/);
    const result = await loadRegionalProvinces("19");

    assert.equal(fetchMock.mock.calls.length, 2);
    assert.equal(result.features[0].properties?.shapeName, "Trapani");
  });
});

describe("loadCommunesForProvince", () => {
  test("loads one province once for parallel calls and normalizes its features", async () => {
    const fetchMock = vi.fn(async () => jsonResponse(featureCollection({
      com_istat_code: "081001",
      name: "Alcamo",
      prov_istat_code: "081",
    })));
    vi.stubGlobal("fetch", fetchMock);
    const { loadCommunesForProvince } = await import("../regionalCommunes.ts");

    const [first, second] = await Promise.all([
      loadCommunesForProvince("19", "081"),
      loadCommunesForProvince("19", "081"),
    ]);

    assert.equal(fetchMock.mock.calls.length, 1);
    assert.equal(first.features[0].id, "081001");
    assert.equal(first.features[0].properties?.shapeID, "081001");
    assert.equal(first.features[0].properties?.shapeName, "Alcamo");
    assert.deepEqual(second, first);
    assert.match(String(fetchMock.mock.calls[0][0]), /limits_R_19_P_081_municipalities\.geojson/);
  });

  test("loads a different province from its own asset", async () => {
    const fetchMock = vi.fn(async () => jsonResponse(featureCollection({
      com_istat_code: "087001",
      name: "Ragusa",
      prov_istat_code: "087",
    })));
    vi.stubGlobal("fetch", fetchMock);
    const { loadCommunesForProvince } = await import("../regionalCommunes.ts");

    await loadCommunesForProvince("19", "081");
    await loadCommunesForProvince("19", "087");

    assert.equal(fetchMock.mock.calls.length, 2);
    assert.match(String(fetchMock.mock.calls[0][0]), /limits_R_19_P_081_municipalities\.geojson/);
    assert.match(String(fetchMock.mock.calls[1][0]), /limits_R_19_P_087_municipalities\.geojson/);
  });

  test("retries after a failed request instead of keeping a rejected promise cached", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ message: "temporary failure" }, 503))
      .mockResolvedValueOnce(jsonResponse(featureCollection({
        com_istat_code: "081001",
        name: "Alcamo",
        prov_istat_code: "081",
      })));
    vi.stubGlobal("fetch", fetchMock);
    const { loadCommunesForProvince } = await import("../regionalCommunes.ts");

    await assert.rejects(loadCommunesForProvince("19", "081"), /HTTP 503/);
    const result = await loadCommunesForProvince("19", "081");

    assert.equal(fetchMock.mock.calls.length, 2);
    assert.equal(result.features[0].properties?.shapeName, "Alcamo");
  });
});
