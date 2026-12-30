import { simplifyOverview } from "./simplify-overview.mjs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const packageRoot = fileURLToPath(new URL("..", import.meta.url));
const assetsRoot = join(packageRoot, "assets");
const generatedRoot = join(assetsRoot, "generated");

async function readFeatureCollection(path) {
  const data = JSON.parse(await readFile(path, "utf8"));
  if (data?.type !== "FeatureCollection" || !Array.isArray(data.features)) {
    throw new Error(`Expected a GeoJSON FeatureCollection: ${path}`);
  }
  return data;
}

async function writeCollections(directory, source, groups, fileName) {
  for (const [key, features] of groups) {
    const path = join(directory, fileName(key));
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, JSON.stringify({ ...source, features }));
  }
}

await rm(generatedRoot, { recursive: true, force: true });
await mkdir(generatedRoot, { recursive: true });
const regionsFile = "limits_IT_regions.geojson";
const regions = simplifyOverview(await readFeatureCollection(join(assetsRoot, regionsFile)));
const { bbox } = regions;
if (bbox.length !== 4 || !bbox.every(Number.isFinite) || bbox[0] >= bbox[2] || bbox[1] >= bbox[3]) {
  throw new Error("Expected valid bounds for the simplified regions.");
}
await writeFile(join(generatedRoot, regionsFile), JSON.stringify(regions));
await writeFile(join(generatedRoot, "regionBounds.ts"),
  `export const regionBounds: [number, number, number, number] = ${JSON.stringify(bbox)};\n`);

const provinceSource = await readFeatureCollection(join(assetsRoot, "limits_IT_provinces.geojson"));
const provincesByRegion = new Map();
const provinceCodes = new Set();

for (const feature of provinceSource.features) {
  const properties = feature.properties ?? {};
  const regionCode = String(Number(properties.reg_istat_code ?? ""));
  const provinceCode = String(properties.prov_istat_code ?? "");
  if (!/^\d+$/.test(regionCode) || regionCode === "0" || !/^\d{3}$/.test(provinceCode)) {
    throw new Error(`Invalid ISTAT codes in province feature: ${JSON.stringify(properties)}`);
  }
  const features = provincesByRegion.get(regionCode) ?? [];
  features.push(feature);
  provincesByRegion.set(regionCode, features);
  provinceCodes.add(provinceCode);
}

await writeCollections(
  join(generatedRoot, "provinces"),
  provinceSource,
  provincesByRegion,
  regionCode => `limits_R_${regionCode}_provinces.geojson`,
);

const municipalitiesByProvince = new Map();
for (let regionCode = 1; regionCode <= 20; regionCode += 1) {
  const sourcePath = join(assetsRoot, `limits_R_${regionCode}_municipalities.geojson`);
  const source = await readFeatureCollection(sourcePath);
  for (const feature of source.features) {
    const provinceCode = String(feature.properties?.prov_istat_code ?? "");
    if (!provinceCodes.has(provinceCode)) {
      throw new Error(`Municipality references unknown province ${provinceCode}: ${sourcePath}`);
    }
    const key = `${regionCode}:${provinceCode}`;
    const features = municipalitiesByProvince.get(key) ?? [];
    features.push(feature);
    municipalitiesByProvince.set(key, features);
  }
}

const expectedProvinceGroups = new Set();
for (const [regionCode, features] of provincesByRegion) {
  for (const feature of features) {
    expectedProvinceGroups.add(`${regionCode}:${feature.properties.prov_istat_code}`);
  }
}
for (const key of expectedProvinceGroups) {
  if (!municipalitiesByProvince.has(key)) {
    throw new Error(`No municipality features found for province ${key}.`);
  }
}

await writeCollections(
  join(generatedRoot, "municipalities"),
  { type: "FeatureCollection" },
  municipalitiesByProvince,
  key => {
    const [regionCode, provinceCode] = key.split(":");
    return `limits_R_${regionCode}_P_${provinceCode}_municipalities.geojson`;
  },
);

console.log(`Generated ${provincesByRegion.size} regional province files and ${municipalitiesByProvince.size} province municipality files.`);
