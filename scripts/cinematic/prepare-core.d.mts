import type { Mesher } from './tree.mjs';

export const RESOLUTIONS: Record<string, [number, number]>;
export interface Shot {
  svg: string;
  config: Record<string, unknown>;
  data: Buffer;
  cloud: Buffer | null;
  settings: Record<string, unknown>;
}
export function planShot(settings: unknown): { fps: number; resolution: string; quality: 'draft' | 'studio' | 'ultra'; config: Record<string, unknown> };
export function shoot(source: { svg: string; config: Record<string, unknown> }, mesher: Mesher, edit?: boolean, smoke?: boolean): Promise<Shot>;
export function writeAssets(dir: string, shot: Shot): void;
