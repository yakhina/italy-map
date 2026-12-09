import type { Feature, FeatureCollection, Geometry, Position, Polygon } from "geojson";

type Coordinate = [number, number];

const SCANLINE_COUNT = 64;

/** Returns the signed planar area of a closed GeoJSON ring. */
function ringArea(ring: Position[]): number {
  let area = 0;
  for (let index = 0; index < ring.length - 1; index += 1) {
    const [x1, y1] = ring[index];
    const [x2, y2] = ring[index + 1];
    area += x1 * y2 - x2 * y1;
  }
  return area / 2;
}

/** Measures a polygon part, subtracting the area of any interior rings. */
function polygonArea(rings: Position[][]): number {
  return Math.max(0, Math.abs(ringArea(rings[0])) - rings.slice(1).reduce((sum, ring) => sum + Math.abs(ringArea(ring)), 0));
}

/** Returns the distance between a point and a boundary segment. */
function distanceToSegment(point: Coordinate, start: Position, end: Position): number {
  const [x, y] = point;
  const [x1, y1] = start;
  const [x2, y2] = end;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lengthSquared = dx * dx + dy * dy;
  const projection = lengthSquared === 0
    ? 0
    : Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / lengthSquared));
  return Math.hypot(x - (x1 + projection * dx), y - (y1 + projection * dy));
}

/** Finds an interior point with the greatest sampled distance from the polygon boundary. */
function polygonLabelPoint(rings: Position[][]): Coordinate | null {
  const outerRing = rings[0];
  if (!outerRing?.length) return null;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const point of outerRing) {
    minY = Math.min(minY, point[1]);
    maxY = Math.max(maxY, point[1]);
  }
  let bestPoint: Coordinate | null = null;
  let bestClearance = -Infinity;

  for (let row = 0; row < SCANLINE_COUNT; row += 1) {
    const y = minY + ((row + 0.5) / SCANLINE_COUNT) * (maxY - minY);
    const intersections: number[] = [];
    for (const ring of rings) {
      for (let index = 0; index < ring.length - 1; index += 1) {
        const [x1, y1] = ring[index];
        const [x2, y2] = ring[index + 1];
        if ((y1 <= y && y < y2) || (y2 <= y && y < y1)) {
          intersections.push(x1 + ((y - y1) * (x2 - x1)) / (y2 - y1));
        }
      }
    }
    intersections.sort((first, second) => first - second);

    for (let index = 0; index < intersections.length - 1; index += 2) {
      const x = (intersections[index] + intersections[index + 1]) / 2;
      const point: Coordinate = [x, y];
      let clearance = Infinity;
      for (const ring of rings) {
        for (let edgeIndex = 0; edgeIndex < ring.length - 1; edgeIndex += 1) {
          clearance = Math.min(clearance, distanceToSegment(point, ring[edgeIndex], ring[edgeIndex + 1]));
        }
      }
      if (clearance > bestClearance) {
        bestPoint = point;
        bestClearance = clearance;
      }
    }
  }

  return bestPoint;
}

/** Selects the largest Polygon component and computes one interior label anchor for it. */
function geometryLabelPoint(geometry: Geometry): Coordinate | null {
  if (geometry.type === "Polygon") return polygonLabelPoint(geometry.coordinates);
  if (geometry.type !== "MultiPolygon") return null;

  const largestPart = geometry.coordinates.reduce<Polygon["coordinates"] | null>(
    (best, part) => !best || polygonArea(part) > polygonArea(best) ? part : best,
    null,
  );
  return largestPart ? polygonLabelPoint(largestPart) : null;
}

/** Creates one point-label feature per province from its acronym and geometry. */
export function provinceLabelCollection(geography: FeatureCollection | undefined): FeatureCollection {
  const features: Feature[] = [];
  for (const feature of geography?.features ?? []) {
    const properties = feature.properties ?? {};
    const id = String(properties.territoryId ?? feature.id ?? "");
    const label = String(properties.prov_acr ?? "");
    if (!id || !label || !feature.geometry) continue;
    const coordinates = geometryLabelPoint(feature.geometry);
    if (!coordinates) continue;
    features.push({
      type: "Feature",
      id: `provinces:${id}`,
      properties: { level: "provinces", territoryId: id, label },
      geometry: { type: "Point", coordinates },
    });
  }
  return { type: "FeatureCollection", features };
}
