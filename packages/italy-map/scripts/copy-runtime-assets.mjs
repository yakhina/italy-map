import { cp, mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const packageRoot = fileURLToPath(new URL("..", import.meta.url));
const sourceAssets = join(packageRoot, "assets", "generated");
const destinationAssets = join(packageRoot, "dist", "assets");

await rm(destinationAssets, { recursive: true, force: true });
await mkdir(destinationAssets, { recursive: true });

for (const file of ["italy-country.geojson", "limits_IT_regions.geojson"]) {
  await cp(join(sourceAssets, file), join(destinationAssets, file));
}
for (const directory of ["provinces", "municipalities"]) {
  await cp(join(sourceAssets, directory), join(destinationAssets, "generated", directory), { recursive: true });
}
