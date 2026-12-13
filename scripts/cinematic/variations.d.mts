export interface FinishRecipe {
  label: string;
  material: string;
  lighting: string;
  polish: number;
  intensity: number;
  angle: number;
  dolly: number;
  keyEnergy: number;
  rimEnergy: number;
}
export const FINISHES: Readonly<Record<string, FinishRecipe>>;
export const VARIATION_LABELS: readonly string[];
export function generateVariations(shot: object, seed?: number): { overrides: Record<string, unknown> }[];
