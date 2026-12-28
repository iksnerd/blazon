/** What follows the folder in `<!-- blazon:assets <folder> [name ...] ratio=W:H -->`, and in `blazon:section`, which takes the same. */

const RATIO = /^ratio=(\d*\.?\d+):(\d*\.?\d+)$/;

/** True for the `ratio=W:H` argument, well written or not: it is never an asset's name. */
export const isRatioArg = (arg: string): boolean => arg.startsWith('ratio=');

export interface FigureArgs {
  /** The assets named, in the order given; none means the whole folder */
  names: string[];
  /** Width over height of the frame every figure gets, when the directive asks for one */
  ratio?: number;
  /** What is wrong with the ratio as written */
  mistake?: string;
}

export function figureArgs(args: readonly string[]): FigureArgs {
  const names = args.filter((arg) => !isRatioArg(arg));
  const [written, ...more] = args.filter(isRatioArg);
  if (written === undefined) return { names };
  if (more.length > 0) return { names, mistake: 'takes one ratio=W:H' };
  const [, width, height] = RATIO.exec(written) ?? [];
  const ratio = Number(width) / Number(height);
  return Number.isFinite(ratio) && ratio > 0 ? { names, ratio } : { names, mistake: `${written} is not a ratio; write ratio=W:H, such as ratio=4:3` };
}
