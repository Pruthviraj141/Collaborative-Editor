export type StrokePoint = {
  x: number;
  y: number;
};

export type SmartStroke = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  thickness: number;
  points: StrokePoint[];
};

export type RecognizedGeometricShape =
  | {
      kind: "line";
      x: number;
      y: number;
      width: number;
      height: number;
      angle: number;
      length: number;
    }
  | {
      kind: "rectangle" | "ellipse" | "triangle";
      x: number;
      y: number;
      width: number;
      height: number;
    };

export type CharacterCluster = {
  strokeIds: string[];
  strokes: SmartStroke[];
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
  color: string;
};

export type WordLineGroup = {
  clusters: CharacterCluster[];
  strokeIds: string[];
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  color: string;
  /** True when gap before cluster `i` should emit a space between words. */
  spaceBefore: boolean[];
};

function dist(a: StrokePoint, b: StrokePoint): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function pointToSegmentDistance(p: StrokePoint, a: StrokePoint, b: StrokePoint): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-6) return dist(p, a);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function rdp(points: ReadonlyArray<StrokePoint>, epsilon: number): StrokePoint[] {
  if (points.length <= 2) return [...points];
  const first = points[0]!;
  const last = points[points.length - 1]!;
  let maxD = -1;
  let maxIdx = 0;
  for (let i = 1; i < points.length - 1; i += 1) {
    const d = pointToSegmentDistance(points[i]!, first, last);
    if (d > maxD) {
      maxD = d;
      maxIdx = i;
    }
  }
  if (maxD > epsilon) {
    const left = rdp(points.slice(0, maxIdx + 1), epsilon);
    const right = rdp(points.slice(maxIdx), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [first, last];
}

function polygonArea(poly: ReadonlyArray<StrokePoint>): number {
  let sum = 0;
  for (let i = 0; i < poly.length; i += 1) {
    const a = poly[i]!;
    const b = poly[(i + 1) % poly.length]!;
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) * 0.5;
}

function interiorAngleDeg(prev: StrokePoint, cur: StrokePoint, next: StrokePoint): number {
  const ux = prev.x - cur.x;
  const uy = prev.y - cur.y;
  const vx = next.x - cur.x;
  const vy = next.y - cur.y;
  const lu = Math.hypot(ux, uy);
  const lv = Math.hypot(vx, vy);
  if (lu < 1e-4 || lv < 1e-4) return 180;
  const cos = Math.max(-1, Math.min(1, (ux * vx + uy * vy) / (lu * lv)));
  return (Math.acos(cos) * 180) / Math.PI;
}

function pruneCollinearCorners(ring: StrokePoint[]): StrokePoint[] {
  const corners = [...ring];
  // Remove closing duplicate if present
  if (corners.length > 1 && dist(corners[0]!, corners[corners.length - 1]!) < 10) {
    corners.pop();
  }
  let changed = true;
  while (changed && corners.length > 3) {
    changed = false;
    for (let i = 0; i < corners.length; i += 1) {
      const prev = corners[(i - 1 + corners.length) % corners.length]!;
      const cur = corners[i]!;
      const next = corners[(i + 1) % corners.length]!;
      const angle = interiorAngleDeg(prev, cur, next);
      if (angle > 152 || dist(prev, cur) < 10) {
        corners.splice(i, 1);
        changed = true;
        break;
      }
    }
  }
  return corners;
}

export function strokeBounds(stroke: SmartStroke): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
  absPoints: StrokePoint[];
} {
  const absPoints = stroke.points.map((p) => ({ x: stroke.x + p.x, y: stroke.y + p.y }));
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of absPoints) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  if (!Number.isFinite(minX)) {
    return { minX: stroke.x, minY: stroke.y, maxX: stroke.x, maxY: stroke.y, width: 0, height: 0, absPoints };
  }
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY, absPoints };
}

function hasNearbyStrokeOnBaseline(
  target: ReturnType<typeof strokeBounds>,
  targetId: string,
  allBounds: ReadonlyArray<{ id: string; box: ReturnType<typeof strokeBounds> }>
): boolean {
  const tCy = (target.minY + target.maxY) * 0.5;
  const maxDim = Math.max(target.width, target.height, 24);
  for (const item of allBounds) {
    if (item.id === targetId) continue;
    const o = item.box;
    const oCy = (o.minY + o.maxY) * 0.5;
    const gapX = Math.max(0, Math.max(o.minX - target.maxX, target.minX - o.maxX));
    const overlapY = Math.min(target.maxY, o.maxY) - Math.max(target.minY, o.minY);
    if (gapX < Math.max(64, maxDim * 1.15) && (overlapY > -16 || Math.abs(tCy - oCy) < maxDim * 0.75)) {
      return true;
    }
  }
  return false;
}

/**
 * Classifies a single freehand stroke into a diagram geometric primitive when
 * unambiguous. Returns null for handwriting characters/digits so EMNIST handles them.
 */
export function classifyGeometricShape(
  stroke: SmartStroke,
  contextStrokes: ReadonlyArray<SmartStroke> = []
): RecognizedGeometricShape | null {
  const box = strokeBounds(stroke);
  const pts = box.absPoints;
  if (pts.length < 2) return null;

  let pathLen = 0;
  for (let i = 1; i < pts.length; i += 1) {
    pathLen += dist(pts[i - 1]!, pts[i]!);
  }
  const first = pts[0]!;
  const last = pts[pts.length - 1]!;
  const chord = dist(first, last);
  const maxDim = Math.max(box.width, box.height);
  if (pathLen < 16) return null;

  const allBoxes = contextStrokes.map((s) => ({ id: s.id, box: strokeBounds(s) }));
  const nearOther = hasNearbyStrokeOnBaseline(box, stroke.id, allBoxes);

  // 1. Straight line detection (only convert long/solo lines so '1', 'I', '-', 't' crossbars aren't hijacked)
  if (chord >= 32 && pathLen / chord < 1.16) {
    let maxPerp = 0;
    for (const p of pts) {
      const d = pointToSegmentDistance(p, first, last);
      if (d > maxPerp) maxPerp = d;
    }
    if (maxPerp <= Math.max(8, chord * 0.085)) {
      const isLongOrSolo = chord >= 88 || (!nearOther && chord >= 58);
      if (isLongOrSolo) {
        const cx = (first.x + last.x) * 0.5;
        const cy = (first.y + last.y) * 0.5;
        const length = Math.max(40, Math.round(chord));
        const angle = (Math.atan2(last.y - first.y, last.x - first.x) * 180) / Math.PI;
        return {
          kind: "line",
          x: Math.round(cx - length * 0.5),
          y: Math.round(cy - 14),
          width: length,
          height: 28,
          angle: Math.round(angle * 10) / 10,
          length
        };
      }
      return null;
    }
  }

  // 2. Closed loop check for triangle / rectangle / ellipse
  const minDim = Math.min(box.width, box.height);
  if (maxDim < 44 || minDim < 28) return null;
  const closeDist = dist(first, last);
  if (closeDist > Math.max(26, maxDim * 0.42)) return null;
  if (pathLen < Math.max(105, 2.0 * maxDim)) return null;

  const closedPts = closeDist > 3 ? [...pts, first] : pts;
  const simplified = rdp(closedPts, Math.max(6, maxDim * 0.075));
  const corners = pruneCollinearCorners(simplified);
  const bboxArea = Math.max(1, box.width * box.height);
  const area = polygonArea(corners);
  const areaRatio = area / bboxArea;

  if (corners.length === 3 && minDim >= 36 && areaRatio >= 0.28) {
    const angles = [0, 1, 2].map((i) =>
      interiorAngleDeg(corners[(i + 2) % 3]!, corners[i]!, corners[(i + 1) % 3]!)
    );
    if (angles.every((a) => a >= 22 && a <= 135)) {
      return {
        kind: "triangle",
        x: Math.round(box.minX),
        y: Math.round(box.minY),
        width: Math.max(56, Math.round(box.width)),
        height: Math.max(48, Math.round(box.height))
      };
    }
  }

  if (corners.length === 4 && minDim >= 36 && areaRatio >= 0.62) {
    const angles = [0, 1, 2, 3].map((i) =>
      interiorAngleDeg(corners[(i + 3) % 4]!, corners[i]!, corners[(i + 1) % 4]!)
    );
    if (angles.every((a) => a >= 56 && a <= 124)) {
      const squareLike = Math.abs(box.width - box.height) / maxDim < 0.16;
      const side = Math.round((box.width + box.height) * 0.5);
      return {
        kind: "rectangle",
        x: Math.round(box.minX),
        y: Math.round(box.minY),
        width: Math.max(56, squareLike ? side : Math.round(box.width)),
        height: Math.max(40, squareLike ? side : Math.round(box.height))
      };
    }
  }

  // 3. Ellipse / Circle — strict size & solo guard so handwritten 'O' or '0' is never mistaken for a circle
  if (maxDim >= 72 && minDim >= 44 && !nearOther) {
    const cx = (box.minX + box.maxX) * 0.5;
    const cy = (box.minY + box.maxY) * 0.5;
    const rx = Math.max(1, box.width * 0.5);
    const ry = Math.max(1, box.height * 0.5);
    const radii = pts.map((p) => Math.hypot((p.x - cx) / rx, (p.y - cy) / ry));
    const meanR = radii.reduce((s, v) => s + v, 0) / radii.length;
    const variance = radii.reduce((s, v) => s + (v - meanR) * (v - meanR), 0) / radii.length;
    const relStd = Math.sqrt(variance) / Math.max(0.01, meanR);

    // Measure angular sweep around center
    let sweep = 0;
    for (let i = 1; i < pts.length; i += 1) {
      const a0 = Math.atan2((pts[i - 1]!.y - cy) / ry, (pts[i - 1]!.x - cx) / rx);
      const a1 = Math.atan2((pts[i]!.y - cy) / ry, (pts[i]!.x - cx) / rx);
      let d = a1 - a0;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      sweep += d;
    }

    if (relStd < 0.22 && Math.abs(sweep) >= 4.4 && areaRatio < 0.86) {
      const circleLike = Math.abs(box.width - box.height) / maxDim < 0.16;
      const dia = Math.round((box.width + box.height) * 0.5);
      return {
        kind: "ellipse",
        x: Math.round(box.minX),
        y: Math.round(box.minY),
        width: Math.max(64, circleLike ? dia : Math.round(box.width)),
        height: Math.max(48, circleLike ? dia : Math.round(box.height))
      };
    }
  }

  return null;
}

/**
 * Groups multi-stroke handwriting glyphs (e.g. A, E, F, H, t, i, 4, 5) into single characters,
 * then organizes characters left-to-right into words/lines.
 */
export function clusterHandwritingStrokes(strokes: ReadonlyArray<SmartStroke>): WordLineGroup[] {
  if (!strokes.length) return [];

  const boxes = strokes.map((s) => ({ stroke: s, box: strokeBounds(s) }));
  const clusters: CharacterCluster[] = boxes.map(({ stroke, box }) => {
    const pad = Math.max(3, stroke.thickness || 2.5);
    const minX = box.minX - pad;
    const minY = box.minY - pad;
    const maxX = box.maxX + pad;
    const maxY = box.maxY + pad;
    return {
      strokeIds: [stroke.id],
      strokes: [stroke],
      minX,
      minY,
      maxX,
      maxY,
      width: Math.max(4, maxX - minX),
      height: Math.max(4, maxY - minY),
      color: stroke.color
    };
  });

  // Merge strokes belonging to the same character (overlapping or crossing strokes, e.g. 't', 'i', 'A', 'E', 'H', '4')
  let merged = true;
  while (merged) {
    merged = false;
    outer: for (let i = 0; i < clusters.length; i += 1) {
      for (let j = i + 1; j < clusters.length; j += 1) {
        const a = clusters[i]!;
        const b = clusters[j]!;
        const overlapX = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX);
        const maxH = Math.max(a.height, b.height, 20);
        const overlapY = Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY);
        const sameCharX = overlapX >= -2;
        const sameCharY = overlapY >= -maxH * 0.45;
        if (sameCharX && sameCharY) {
          a.strokeIds.push(...b.strokeIds);
          a.strokes.push(...b.strokes);
          a.minX = Math.min(a.minX, b.minX);
          a.minY = Math.min(a.minY, b.minY);
          a.maxX = Math.max(a.maxX, b.maxX);
          a.maxY = Math.max(a.maxY, b.maxY);
          a.width = Math.max(4, a.maxX - a.minX);
          a.height = Math.max(4, a.maxY - a.minY);
          clusters.splice(j, 1);
          merged = true;
          break outer;
        }
      }
    }
  }

  // Sort top-to-bottom then left-to-right into baseline word groups
  clusters.sort((a, b) => {
    const cyA = (a.minY + a.maxY) * 0.5;
    const cyB = (b.minY + b.maxY) * 0.5;
    const tol = Math.max(24, Math.min(a.height, b.height) * 0.7);
    if (Math.abs(cyA - cyB) > tol) return cyA - cyB;
    return a.minX - b.minX;
  });

  const groups: WordLineGroup[] = [];
  for (const cluster of clusters) {
    const cCy = (cluster.minY + cluster.maxY) * 0.5;
    let target: WordLineGroup | null = null;
    for (const group of groups) {
      const gCy = (group.minY + group.maxY) * 0.5;
      const gH = Math.max(26, group.maxY - group.minY);
      const last = group.clusters[group.clusters.length - 1]!;
      const gapX = cluster.minX - last.maxX;
      if (Math.abs(cCy - gCy) <= gH * 0.75 && gapX >= -8 && gapX <= gH * 2.1) {
        target = group;
        break;
      }
    }
    if (!target) {
      groups.push({
        clusters: [cluster],
        strokeIds: [...cluster.strokeIds],
        minX: cluster.minX,
        minY: cluster.minY,
        maxX: cluster.maxX,
        maxY: cluster.maxY,
        color: cluster.color,
        spaceBefore: [false]
      });
    } else {
      const prev = target.clusters[target.clusters.length - 1]!;
      const avgH = Math.max(24, target.maxY - target.minY, cluster.height);
      const gapX = cluster.minX - prev.maxX;
      target.spaceBefore.push(gapX > avgH * 0.65);
      target.clusters.push(cluster);
      target.strokeIds.push(...cluster.strokeIds);
      target.minX = Math.min(target.minX, cluster.minX);
      target.minY = Math.min(target.minY, cluster.minY);
      target.maxX = Math.max(target.maxX, cluster.maxX);
      target.maxY = Math.max(target.maxY, cluster.maxY);
    }
  }

  return groups;
}

/**
 * Rasterizes a character stroke cluster into a 28x28 grayscale [0..1] vector
 * matching EMNIST centering (20x20 inner frame inside 28x28 with anti-aliased strokes).
 */
export function rasterizeClusterTo28x28(cluster: CharacterCluster): Float32Array {
  const out = new Float32Array(784);
  const w = Math.max(1, cluster.width);
  const h = Math.max(1, cluster.height);
  const scale = 18 / Math.max(w, h);
  const scaledW = w * scale;
  const scaledH = h * scale;
  const offsetX = 14 - scaledW * 0.5;
  const offsetY = 14 - scaledH * 0.5;

  const segments: Array<{ ax: number; ay: number; bx: number; by: number }> = [];
  for (const stroke of cluster.strokes) {
    const pts = stroke.points.map((p) => ({
      x: (stroke.x + p.x - cluster.minX) * scale + offsetX,
      y: (stroke.y + p.y - cluster.minY) * scale + offsetY
    }));
    if (pts.length === 1) {
      const p = pts[0]!;
      segments.push({ ax: p.x, ay: p.y, bx: p.x, by: p.y });
    } else {
      for (let i = 1; i < pts.length; i += 1) {
        const a = pts[i - 1]!;
        const b = pts[i]!;
        segments.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y });
      }
    }
  }

  if (!segments.length) return out;

  const radius = 0.85;
  const feather = 1.15;
  let maxVal = 0;

  for (let py = 0; py < 28; py += 1) {
    const cy = py + 0.5;
    for (let px = 0; px < 28; px += 1) {
      const cx = px + 0.5;
      let minD = Infinity;
      for (const seg of segments) {
        const dx = seg.bx - seg.ax;
        const dy = seg.by - seg.ay;
        const lenSq = dx * dx + dy * dy;
        let d: number;
        if (lenSq <= 1e-6) {
          d = Math.hypot(cx - seg.ax, cy - seg.ay);
        } else {
          const t = Math.max(0, Math.min(1, ((cx - seg.ax) * dx + (cy - seg.ay) * dy) / lenSq));
          d = Math.hypot(cx - (seg.ax + t * dx), cy - (seg.ay + t * dy));
        }
        if (d < minD) minD = d;
      }
      const val = Math.max(0, Math.min(1, 1 - (minD - radius) / feather));
      if (val > maxVal) maxVal = val;
      out[py * 28 + px] = val;
    }
  }

  if (maxVal > 0.01) {
    const inv = 1 / maxVal;
    for (let i = 0; i < 784; i += 1) {
      out[i] = out[i]! * inv;
    }
  }

  return out;
}

