import { isObject } from '../shared/plugin.js';
import { readBezier, readDuration } from '../platform-tokens/motion.js';
import { DEFAULT_MOTION, type Motion } from './timeline.js';

// How the brand moves, from the `duration` and `cubicBezier` tokens in brand.json (the types blazon.platform-tokens writes for native apps). A token that
// cannot be read is left out, as there.

/** A reveal lasts four times the brand's longest duration token, held between these. A brand whose longest is 200 ms reveals in 0.8 s, as the default does. */
const REVEAL = { factor: 4, minSeconds: 0.4, maxSeconds: 1.2 };

/** The brand's motion: the longest duration token sets the reveal, and the first easing token sets the curve. Without them, the defaults. */
export function readMotion(root: Record<string, unknown>): Motion {
  const tokens = (Array.isArray(root.tokens) ? root.tokens : []).filter(isObject);
  const longestMs = Math.max(0, ...tokens.filter((token) => token.type === 'duration').map((token) => readDuration(token.resolvedValue) ?? 0));
  const curves = tokens.filter((token) => token.type === 'cubicBezier').map((token) => readBezier(token.resolvedValue));
  const curve = curves.find((found): found is [number, number, number, number] => typeof found !== 'string');
  return {
    revealSeconds: longestMs > 0 ? Math.min(REVEAL.maxSeconds, Math.max(REVEAL.minSeconds, (longestMs * REVEAL.factor) / 1000)) : DEFAULT_MOTION.revealSeconds,
    curve: curve ?? DEFAULT_MOTION.curve,
  };
}
