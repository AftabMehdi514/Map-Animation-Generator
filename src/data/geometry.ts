import type { Feature, Position } from "geojson";

export type LngLat = [number, number];
export type LngLatBounds = [LngLat, LngLat];

function walkPositions(coords: unknown, visit: (pos: Position) => void): void {
  if (!Array.isArray(coords) || coords.length === 0) return;
  if (typeof coords[0] === "number") {
    visit(coords as Position);
    return;
  }
  for (const child of coords) walkPositions(child, visit);
}

function ringCentroid(ring: Position[]): { x: number; y: number; area: number } {
  let twiceArea = 0;
  let x = 0;
  let y = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x1, y1] = ring[j];
    const [x2, y2] = ring[i];
    const cross = x1 * y2 - x2 * y1;
    twiceArea += cross;
    x += (x1 + x2) * cross;
    y += (y1 + y2) * cross;
  }
  if (Math.abs(twiceArea) < 1e-12) {
    const mid = ring[Math.floor(ring.length / 2)] ?? [0, 0];
    return { x: mid[0], y: mid[1], area: 0 };
  }
  return {
    x: x / (3 * twiceArea),
    y: y / (3 * twiceArea),
    area: Math.abs(twiceArea / 2),
  };
}

function polygonsOf(feature: Feature): Position[][][] {
  const geom = feature.geometry;
  if (!geom) return [];
  if (geom.type === "Polygon") return [geom.coordinates];
  if (geom.type === "MultiPolygon") return geom.coordinates;
  return [];
}

export function largestPolygon(feature: Feature): Position[][] | null {
  let best: Position[][] | null = null;
  let bestArea = -1;
  for (const polygon of polygonsOf(feature)) {
    const outer = polygon[0];
    if (!outer) continue;
    const { area } = ringCentroid(outer);
    if (area > bestArea) {
      bestArea = area;
      best = polygon;
    }
  }
  return best;
}

export function labelPoint(feature: Feature): LngLat {
  const polygon = largestPolygon(feature);
  if (polygon?.[0]) {
    const { x, y } = ringCentroid(polygon[0]);
    return [x, y];
  }
  const [sw, ne] = featureBounds(feature);
  return [(sw[0] + ne[0]) / 2, (sw[1] + ne[1]) / 2];
}

export function featureBounds(feature: Feature): LngLatBounds {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  walkPositions(feature.geometry && "coordinates" in feature.geometry
    ? feature.geometry.coordinates
    : [], ([x, y]) => {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  });
  if (!Number.isFinite(minX)) return [[-20, -20], [20, 20]];
  return [[minX, minY], [maxX, maxY]];
}

/** If a country crosses the antimeridian, bounding the whole feature zooms to the world. */
export function cameraBounds(feature: Feature): LngLatBounds {
  const full = featureBounds(feature);
  const span = full[1][0] - full[0][0];
  if (span <= 180) return full;
  const polygon = largestPolygon(feature);
  if (!polygon) return full;
  return featureBounds({
    type: "Feature",
    properties: {},
    geometry: { type: "Polygon", coordinates: polygon },
  });
}
