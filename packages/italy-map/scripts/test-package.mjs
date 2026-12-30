import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const packageJson = JSON.parse(readFileSync(join(packageRoot, "package.json"), "utf8"));
const npmCache = join(tmpdir(), "react-italy-map-npm-cache");
const npmEnv = { ...process.env, npm_config_cache: npmCache };

const build = spawnSync("npm", ["run", "build"], { cwd: packageRoot, env: npmEnv, stdio: "inherit" });
if (build.status !== 0) process.exit(build.status ?? 1);

const packOutput = execFileSync("npm", ["pack", "--dry-run", "--json", "--ignore-scripts", "--cache", npmCache], {
  cwd: packageRoot,
  env: npmEnv,
  encoding: "utf8",
  stdio: ["ignore", "pipe", "inherit"],
});
const packedFiles = new Set(JSON.parse(packOutput)[0].files.map(file => file.path));

assert.deepEqual(packageJson.files, ["dist", "THIRD_PARTY_NOTICES.md"], "only dist and third-party notices should be allowlisted");
assert.ok([...packedFiles].every(path => !/(^|\/)tests?\//.test(path)), "tests must not be packed");

assert.ok(![...packedFiles].some(path => path.endsWith("italy-country.geojson")));
assert.doesNotMatch(readFileSync(join(packageRoot, "dist/italy-map.js"), "utf8"), /italy-country\.geojson/);

const requiredFiles = [
  "THIRD_PARTY_NOTICES.md",
  "dist/italy-map.js",
  "dist/index.d.ts",
  "dist/italy-map.css",
  "dist/themes.css",
  "dist/theme.js",
  "dist/themes/theme.d.ts",
  "dist/assets/limits_IT_regions.geojson",
];
for (const path of requiredFiles) {
  assert.ok(packedFiles.has(path), `package is missing ${path}`);
}

const provinceFiles = [...packedFiles].filter(path => /^dist\/assets\/generated\/provinces\/[^/]+\.geojson$/.test(path));
const communeFiles = [...packedFiles].filter(path => /^dist\/assets\/generated\/municipalities\/[^/]+\.geojson$/.test(path));
assert.equal(provinceFiles.length, 20, "all regional province files should be packed");
assert.equal(communeFiles.length, 110, "all per-province commune files should be packed");

for (const [exportName, exportTarget] of Object.entries(packageJson.exports)) {
  if (exportName === "./assets/*") continue;
  for (const target of Object.values(typeof exportTarget === "string" ? { default: exportTarget } : exportTarget)) {
    if (typeof target !== "string" || !target.startsWith("./dist/")) continue;
    assert.ok(existsSync(join(packageRoot, target)), `export ${exportName} points to a missing file: ${target}`);
  }
}

const declarations = readFileSync(join(packageRoot, "dist/index.d.ts"), "utf8");
for (const publicType of ["ItalyMap", "ItalyMapProps", "ItalyMapHandle", "ItalyMapTheme", "MapPoint", "Territory"]) {
  assert.ok(declarations.includes(publicType), `public declarations are missing ${publicType}`);
}

console.log(`Package contract passed: ${provinceFiles.length} province assets, ${communeFiles.length} commune assets, and ${packedFiles.size} packed files.`);
