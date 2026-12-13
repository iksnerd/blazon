export interface Mesher {
  extrude(svg: string, config?: Record<string, unknown>): unknown;
  binary(group: unknown): Promise<Buffer>;
}
export function readTree(text: string): unknown;
export function treeMesher(tree: unknown): Mesher;
