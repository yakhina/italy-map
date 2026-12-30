import TinyQueue from "tinyqueue";

const round = value => Number(value.toFixed(5));
const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
const cell = value => Math.floor(value * 50);

// Weighted Visvalingam using local longitude scaling and a smaller weight for acute angles.
function importance(a, b, c) {
  const scale = Math.cos(b.y * Math.PI / 180);
  const x = (a.x - b.x) * scale, y = a.y - b.y;
  const u = (c.x - b.x) * scale, v = c.y - b.y;
  const cosine = (x * u + y * v) / (Math.hypot(x, y) * Math.hypot(u, v));
  return Math.abs(x * v - y * u) * (1 - 0.7 * cosine);
}

// Avoid moving a boundary across another vertex, including islands and holes.
function containsVertex(grid, a, b, c) {
  for (let x = cell(Math.min(a.x, b.x, c.x)); x <= cell(Math.max(a.x, b.x, c.x)); x++) {
    for (let y = cell(Math.min(a.y, b.y, c.y)); y <= cell(Math.max(a.y, b.y, c.y)); y++) {
      for (const p of grid.get(x + "," + y) ?? []) {
        if (p.removed || p === a || p === b || p === c) continue;
        const sides = [cross(a, b, p), cross(b, c, p), cross(c, a, p)];
        if (Math.min(...sides) >= 0 || Math.max(...sides) <= 0) return true;
      }
    }
  }
  return false;
}

// Measure the turn in a local metric plane. Reversing a shared edge gives the same cut.
function cornerCut(prev, p, next) {
  const scale = Math.cos(p.y * Math.PI / 180);
  const ax = (p.x - prev.x) * scale, ay = p.y - prev.y;
  const bx = (next.x - p.x) * scale, by = next.y - p.y;
  const turn = Math.atan2(Math.abs(ax * by - ay * bx), ax * bx + ay * by) * 180 / Math.PI;
  if (turn <= 10) return 0;
  if (turn < 30 || turn > 90) return 0.125;
  return 0.25;
}

// One Chaikin pass. Keep junctions fixed and cut shared corners identically in either direction.
function smoothRing(nodes, grid) {
  const points = [];
  nodes.forEach((p, i) => {
    const prev = nodes[(i + nodes.length - 1) % nodes.length];
    const next = nodes[(i + 1) % nodes.length];
    const cut = p.neighbors.size === 2 ? cornerCut(prev, p, next) : 0;
    if (!cut || containsVertex(grid, prev, p, next)) {
      points.push([p.x, p.y]);
      return;
    }
    for (const q of [prev, next]) {
      points.push([round(p.x + cut * (q.x - p.x)), round(p.y + cut * (q.y - p.y))]);
    }
  });
  return points;
}

export function simplifyOverview(collection) {
  const vertices = new Map();
  const grid = new Map();
  const rings = collection.features.flatMap(({ geometry }) =>
    geometry.type === "Polygon" ? geometry.coordinates : geometry.coordinates.flat());
  let remaining = 0;

  // Share nodes across rings so both sides of each regional border change together.
  for (const ring of rings) {
    const nodes = ring.slice(0, -1).map(pair => {
      const [x, y] = pair.map(round);
      const key = x + "," + y;
      if (!vertices.has(key)) {
        const node = { x, y, neighbors: new Set(), count: 0 };
        vertices.set(key, node);
        const bucket = cell(x) + "," + cell(y);
        if (!grid.has(bucket)) grid.set(bucket, []);
        grid.get(bucket).push(node);
      }
      return vertices.get(key);
    }).filter((p, i, all) => p !== all[(i + 1) % all.length]);
    remaining += nodes.length;
    nodes.forEach((p, i) => {
      p.count++;
      p.neighbors.add(nodes[(i + 1) % nodes.length]);
      p.neighbors.add(nodes[(i + nodes.length - 1) % nodes.length]);
    });
    ring.splice(0, ring.length, ...nodes);
  }

  const queue = new TinyQueue([], (a, b) => a.score - b.score);
  function enqueue(node) {
    if (node.neighbors.size !== 2) return;
    const [a, c] = node.neighbors;
    node.entry = { node, score: importance(a, node, c) };
    queue.push(node.entry);
  }
  vertices.forEach(enqueue);
  const target = Math.round(remaining * 0.40);
  while (remaining > target && queue.length) {
    const entry = queue.pop();
    const b = entry.node;
    if (b.removed || entry !== b.entry) continue;
    const [a, c] = b.neighbors;
    if (a.neighbors.has(c) || containsVertex(grid, a, b, c)) continue;
    b.removed = true;
    remaining -= b.count;
    a.neighbors.delete(b);
    c.neighbors.delete(b);
    a.neighbors.add(c);
    c.neighbors.add(a);
    enqueue(a);
    enqueue(c);
  }

  const bounds = [Infinity, Infinity, -Infinity, -Infinity];
  for (const ring of rings) {
    const points = smoothRing(ring.filter(p => !p.removed), grid);
    for (const [x, y] of points) {
      bounds[0] = Math.min(bounds[0], x);
      bounds[1] = Math.min(bounds[1], y);
      bounds[2] = Math.max(bounds[2], x);
      bounds[3] = Math.max(bounds[3], y);
    }
    if (points.length < 3) throw new Error("Collapsed overview ring");
    ring.splice(0, ring.length, ...points, points[0]);
  }
  return { ...collection, bbox: bounds };
}
