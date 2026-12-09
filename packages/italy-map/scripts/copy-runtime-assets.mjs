import { cp, mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const packageRoot = fileURLToPath(new URL("..", import.meta.url));
const sourceAssets = join(packageRoot, "assets");
const destinationAssets = join(packageRoot, "dist", "assets");

await rm(destinationAssets, { recursive: true, force: true });
await mkdir(destinationAssets, { recursive: true });

for (const asset of ["italy-country.geojson", "limits_IT_regions.geojson", "generated"]) {
  await cp(join(sourceAssets, asset), join(destinationAssets, asset), { recursive: true });
}
