/** A rem is read as 16px: neither a token file nor a sidecar states a root size, and the browser default is the only honest guess. */
export const REM_PX = 16;

/** The pixels of a px or rem amount. */
export const toPx = (value: number, unit: unknown): number => (unit === 'rem' ? value * REM_PX : value);
