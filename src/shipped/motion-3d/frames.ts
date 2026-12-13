import { createHash } from 'node:crypto';

/** Six frame numbers spread from the first to the last of `count`. */
export const sampleFrames = (count: number): number[] => Array.from({ length: 6 }, (_, i) => Math.round((i * (count - 1)) / 5));

/** True when every sampled frame is the same bytes: Godot stopped drawing, and the clip would be one still (often an empty one). */
export function isFrozen(samples: readonly Buffer[]): boolean {
  const digests = new Set(samples.map((bytes) => createHash('sha256').update(bytes).digest('hex')));
  return samples.length > 1 && digests.size === 1;
}

export const frozenMessage =
  'Godot wrote the same frame for the whole clip, so nothing was saved. Run the build again with the Mac unlocked and its display awake. If it repeats, check that no other Godot window is in front.';
