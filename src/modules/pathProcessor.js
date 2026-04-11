/**
 * Ramer-Douglas-Peucker path simplification.
 *
 * Removes points that deviate less than `epsilon` pixels from the line
 * connecting their neighbours. Kills noise while preserving intentional turns.
 *
 * Higher epsilon  = more aggressive (cleaner, fewer points).
 * Lower  epsilon  = more faithful to the original path.
 */
export function simplifyPath(points, epsilon = 3.0) {
  if (points.length <= 2) return points;

  const start = points[0];
  const end   = points[points.length - 1];

  let maxDist  = 0;
  let maxIndex = 0;

  for (let i = 1; i < points.length - 1; i++) {
    const dist = _perpDist(points[i], start, end);
    if (dist > maxDist) { maxDist = dist; maxIndex = i; }
  }

  if (maxDist > epsilon) {
    const left  = simplifyPath(points.slice(0, maxIndex + 1), epsilon);
    const right = simplifyPath(points.slice(maxIndex), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [start, end];
}

/**
 * Chaikin corner-cutting algorithm.
 *
 * Each iteration replaces every segment with two new points placed at
 * 25 % and 75 % along it. The result is a smooth curve that passes near
 * (but not through) the original control points, with sharp corners
 * progressively rounded out.
 *
 * 2 iterations gives clearly smoother strokes while keeping letter shapes.
 * 3 iterations is very smooth — good for cursive / flowing strokes.
 *
 * The first and last points are kept fixed so the stroke endpoints don't
 * drift from where the user started/stopped.
 */
export function chaikinSmooth(points, iterations = 2) {
  if (points.length <= 2) return points;

  let pts = points;
  for (let iter = 0; iter < iterations; iter++) {
    const next = [pts[0]]; // pin start
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      next.push(
        { x: 0.75 * p0.x + 0.25 * p1.x,  y: 0.75 * p0.y + 0.25 * p1.y },
        { x: 0.25 * p0.x + 0.75 * p1.x,  y: 0.25 * p0.y + 0.75 * p1.y },
      );
    }
    next.push(pts[pts.length - 1]); // pin end
    pts = next;
  }
  return pts;
}

// ── Internal ─────────────────────────────────────────────────────────────────

function _perpDist(point, lineStart, lineEnd) {
  const dx = lineEnd.x - lineStart.x;
  const dy = lineEnd.y - lineStart.y;

  if (dx === 0 && dy === 0) {
    return Math.sqrt((point.x - lineStart.x) ** 2 + (point.y - lineStart.y) ** 2);
  }

  const t = Math.max(0, Math.min(1,
    ((point.x - lineStart.x) * dx + (point.y - lineStart.y) * dy) / (dx * dx + dy * dy)
  ));

  return Math.sqrt(
    (point.x - (lineStart.x + t * dx)) ** 2 +
    (point.y - (lineStart.y + t * dy)) ** 2
  );
}
