export type Point = { x: number; y: number };

/** Corners of a hexagon standing on its tip, clockwise from the top. */
export function hexagonPoints(cx: number, cy: number, radius: number): Point[] {
  return Array.from({ length: 6 }, (_, i) => {
    const angle = (Math.PI / 180) * (60 * i - 90);
    return { x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) };
  });
}

/** The same hexagon as an SVG path with softened corners. */
export function hexagonPath(cx: number, cy: number, radius: number, corner = 0.18): string {
  const points = hexagonPoints(cx, cy, radius);
  const between = (from: Point, to: Point) =>
    `${(from.x + (to.x - from.x) * corner).toFixed(2)} ${(from.y + (to.y - from.y) * corner).toFixed(2)}`;
  const corners = points.map((point, i) => {
    const before = between(point, points[(i + 5) % 6]);
    const after = between(point, points[(i + 1) % 6]);
    return `${i === 0 ? 'M' : 'L'}${before}Q${point.x.toFixed(2)} ${point.y.toFixed(2)} ${after}`;
  });
  return `${corners.join('')}Z`;
}
