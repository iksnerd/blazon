import { readColor, type Rgba } from './colors.js';

// Reading gradient, duration and cubicBezier tokens for native apps. Nothing here writes a file. A value that is there and cannot be read is a
// reason (a string) and the token is left out.

export interface GradientStop {
  color: Rgba;
  /** 0 to 1 */
  position: number;
  /** The color is outside sRGB and was clamped */
  clamped: boolean;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

const numberOf = (value: unknown): number | undefined => {
  const n = typeof value === 'number' ? value : typeof value === 'string' && /^[+-]?(\d+\.?\d*|\.\d+)$/.test(value.trim()) ? Number(value) : undefined;
  return n !== undefined && Number.isFinite(n) ? n : undefined;
};

/**
 * The stops of a gradient token's resolved value (an array of `{ color, position }`, aliases already replaced). A position is held to 0 to 1, as the
 * CSS the brand book writes does, and never goes back before the stop that comes first, so the stops are in order. A reason when it has fewer
 * than two stops or one it cannot read.
 */
export function readGradient(resolved: unknown): GradientStop[] | string {
  if (!Array.isArray(resolved) || resolved.length < 2) return `its value is not an array of at least two stops (${JSON.stringify(resolved)})`;
  const stops: GradientStop[] = [];
  let previous = 0;
  for (const [at, stop] of resolved.entries()) {
    if (!isRecord(stop)) return `stop ${at + 1} is not an object with a color and a position`;
    const position = numberOf(stop.position);
    if (position === undefined) return `stop ${at + 1} has a position that is not a number (${JSON.stringify(stop.position)})`;
    const color = readColor(stop.color);
    if (!color) return `stop ${at + 1} has a color the plugin cannot read (${JSON.stringify(stop.color)})`;
    previous = Math.max(previous, Math.min(1, Math.max(0, position)));
    stops.push({ color: color.color, position: previous, clamped: color.clamped });
  }
  return stops;
}

/** A duration in milliseconds, from `{ value, unit }` or a string such as "200ms" or "0.3s"; undefined for another unit, a negative or a value that is not a number */
export function readDuration(resolved: unknown): number | undefined {
  let amount: unknown;
  let unit: unknown;
  if (isRecord(resolved)) ({ value: amount, unit } = resolved);
  else if (typeof resolved === 'string') {
    const match = /^([+-]?(?:\d+\.?\d*|\.\d+))(ms|s)$/i.exec(resolved.trim());
    if (!match) return undefined;
    amount = Number(match[1]);
    unit = match[2]!.toLowerCase();
  }
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0) return undefined;
  const ms = unit === 'ms' ? amount : unit === 's' ? amount * 1000 : undefined;
  return ms === undefined ? undefined : Number(ms.toFixed(3));
}

/** The four numbers of a cubicBezier value (x1, y1, x2, y2); x1 and x2 are held to 0 to 1 by CSS and by every platform here. A reason when it is not that. */
export function readBezier(resolved: unknown): [number, number, number, number] | string {
  if (!Array.isArray(resolved) || resolved.length !== 4 || !resolved.every((n) => typeof n === 'number' && Number.isFinite(n)))
    return `its value is not an array of four numbers (${JSON.stringify(resolved)})`;
  const [x1, y1, x2, y2] = resolved as [number, number, number, number];
  if (x1 < 0 || x1 > 1 || x2 < 0 || x2 > 1) return `its x values (the first and third number) are not within 0 and 1 (${JSON.stringify(resolved)})`;
  return [x1, y1, x2, y2];
}
