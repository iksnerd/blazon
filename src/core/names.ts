/** The shape of an environment variable's name. */
export const ENV_NAME = /^[A-Z_][A-Z0-9_]*$/;

/** "photography" becomes "Photography", "iconUsage" becomes "Icon usage". */
export function humanize(segment: string): string {
  const words = segment.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[-_]/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** The dotted path one level up; "" at the top. */
export function parentOf(path: string): string {
  return path.slice(0, Math.max(0, path.lastIndexOf('.')));
}
