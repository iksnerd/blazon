// The motion of the templates as functions of time alone: no clock, no animation engine, no randomness. The page calls them for every frame, so the
// same time is always the same picture. They are written to be read by the page as text (`timelines.toString()`), so everything they use is
// inside `timelines` and refers to nothing outside it.

/** How the brand moves: how long a reveal takes, and the curve it eases along (the two control points of a cubic Bezier, as CSS writes it). */
export interface Motion {
  revealSeconds: number;
  curve: [number, number, number, number];
}

/** What a brand with no duration or easing tokens moves like: a reveal of 0.8 s along a soft ease-out, which settles over the whole move. */
export const DEFAULT_MOTION: Motion = { revealSeconds: 0.8, curve: [0.25, 0.6, 0.25, 1] };

export interface StingPose {
  /** 0 to 1 */
  logoOpacity: number;
  logoScale: number;
  /** 1 when the logo starts, 0 once it is in: how far below its place it still is, as a share of a small distance */
  logoDrop: number;
  /** How much of the line is drawn, 0 to 1, from the middle outwards */
  lineProgress: number;
  /** How far into the video, 0 to 1: what the slow drift of the hold follows */
  drift: number;
}

export interface CardPose {
  /** How much of the rule is drawn, 0 to 1, from its left end */
  rule: number;
  /** Where a masked line sits, as a share of its mask: 1 is hidden below, 0 is in place */
  titleY: number;
  subtitleY: number;
  logoOpacity: number;
  logoDrop: number;
  drift: number;
}

export interface ThirdPose {
  /** How much of the plate is open, 0 to 1, from its left edge */
  plate: number;
  /** Where a masked line sits, as a share of its mask: 1 is hidden below, 0 is in place */
  titleY: number;
  subtitleY: number;
  drift: number;
}

export interface SocialPose {
  /** How much of the rule is drawn, 0 to 1, from its left end */
  rule: number;
  /** Where each word of the headline sits in its own mask, in reading order: 1 is hidden below, 0 is in place */
  wordY: number[];
  subtitleY: number;
  /** 0 to 1: how far the headline has settled up to make room for the logo, which is as visible as this */
  lockup: number;
  /** 1 when the logo starts, 0 once it is in: how far below its place it still is, as a share of a small distance */
  logoDrop: number;
  drift: number;
}

export interface Timelines {
  /** `t` is a time in seconds and `length` the time of the video's last frame, at which everything has left */
  'logo-sting': (t: number, length: number, motion: Motion) => StingPose;
  'title-card': (t: number, length: number, motion: Motion) => CardPose;
  'lower-third': (t: number, length: number, motion: Motion) => ThirdPose;
  /** `words` is the number of words of the headline */
  'social-video': (t: number, length: number, motion: Motion, words: number) => SocialPose;
  /** The brand's curve as an ease-out, and its time reversal as an ease-in, for a progress from 0 to 1 */
  curves: (motion: Motion) => { easeOut: (x: number) => number; easeIn: (x: number) => number };
  /** How visible a masked line is at a place in its mask (0 in place, 1 hidden): not at all when hidden, so no sliver of it shows at the mask's edge */
  textOpacity: (y: number) => number;
}

/**
 * The poses of each template at `t` seconds of a video whose last frame is at `length` seconds. Every template says the same thing in the same
 * rhythm: a move takes `reveal` (the brand's), the parts of a sequence start one `step` (18% of a move) after one another, and the exit is the entry
 * run backwards: the same move, the same step, the last part in the first to go. The sequence is shortened when the video is too short to hold it.
 * The first and the last frame are empty, and while the video holds, `drift` carries a slow movement through all of it.
 */
export function timelines(): Timelines {
  const clamp = (x: number) => Math.min(1, Math.max(0, x));
  /** 0 before `start`, 1 from `start + span`, and exactly those at the ends */
  const seg = (t: number, start: number, span: number) => (t >= start + span ? 1 : t <= start ? 0 : (t - start) / span);
  /** The cubic Bezier through (0,0), (x1,y1), (x2,y2), (1,1) as a function of x, found by a fixed number of bisections */
  const bezier = (curve: [number, number, number, number]) => {
    const [x1, y1, x2, y2] = curve;
    const at = (a: number, b: number, u: number) => 3 * a * (1 - u) * (1 - u) * u + 3 * b * (1 - u) * u * u + u * u * u;
    return (x: number) => {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      let low = 0;
      let high = 1;
      for (let step = 0; step < 40; step++) {
        const middle = (low + high) / 2;
        if (at(x1, x2, middle) < x) low = middle;
        else high = middle;
      }
      return at(y1, y2, (low + high) / 2);
    };
  };
  const curves = (motion: Motion) => {
    const easeOut = bezier(motion.curve);
    return { easeOut, easeIn: (x: number) => 1 - easeOut(1 - x) };
  };
  /**
   * The moves of one template: `into(order)` is the progress of the part that starts `order` steps into the entry, and `outOf(order)` the progress
   * of its exit, which starts `order` steps before the last part's end: the part that came in first goes last. `order` goes up to `steps`.
   */
  const moves = (t: number, length: number, motion: Motion, steps: number) => {
    const { easeOut, easeIn } = curves(motion);
    const pad = Math.min(0.12, length * 0.03);
    // A sequence is a move and `steps` steps; it and its exit take at most 85% of the video
    const fit = Math.min(1, (length * 0.85 - 2 * pad) / 2 / (motion.revealSeconds * (1 + 0.18 * steps)));
    const reveal = motion.revealSeconds * fit;
    const step = reveal * 0.18;
    const end = length - pad;
    return {
      into: (order: number) => easeOut(seg(t, pad + order * step, reveal)),
      outOf: (order: number) => easeIn(seg(t, end - reveal - order * step, reveal)),
      drift: clamp(t / length),
      pad,
      step,
      reveal,
      end,
    };
  };

  return {
    curves,
    textOpacity: (y) => clamp((0.8 - Math.abs(y)) / 0.4),
    'logo-sting': (t, length, motion) => {
      // The line draws first, the logo rises in over its middle, and the line settles to its full width under it
      const { into, outOf, drift } = moves(t, length, motion, 4);
      const logo = into(2.5) * (1 - outOf(2.5));
      return {
        logoOpacity: logo,
        logoScale: 0.96 + 0.04 * into(2.5),
        logoDrop: 1 - into(2.5),
        lineProgress: 0.55 * into(0) * (1 - outOf(0)) + 0.45 * into(4) * (1 - outOf(4)),
        drift,
      };
    },
    'title-card': (t, length, motion) => {
      // Rule, title, subtitle, logo, and back out in the other order
      const { into, outOf, drift } = moves(t, length, motion, 3);
      return {
        rule: into(0) * (1 - outOf(0)),
        titleY: 1 - into(1) * (1 - outOf(1)),
        subtitleY: 1 - into(2) * (1 - outOf(2)),
        logoOpacity: into(3) * (1 - outOf(3)),
        logoDrop: 1 - into(3),
        drift,
      };
    },
    'social-video': (t, length, motion, words) => {
      // The rule draws and the words rise one after another (half a step apart, at most 2.5 steps in all), then the subtitle. Later, the headline settles
      // up while the logo comes in; out, the logo and the settling go first, then the rest in the order of the card, and the last frame is empty.
      const perWord = words > 1 ? Math.min(0.5, 2.5 / (words - 1)) : 0;
      const subtitleOrder = 0.8 + (words - 1) * perWord + 1;
      const lockupOut = subtitleOrder + 1;
      const { into, outOf, drift, pad, step, reveal, end } = moves(t, length, motion, lockupOut);
      // The lockup comes in so that it holds for half a move before it leaves: as late as the mirrored exit allows
      const lockupIn = Math.max(lockupOut, (end - reveal - lockupOut * step - 1.5 * reveal - pad) / step);
      return {
        rule: into(0) * (1 - outOf(0)),
        wordY: Array.from({ length: words }, (_, index) => 1 - into(0.8 + index * perWord) * (1 - outOf(0.8 + index * perWord))),
        subtitleY: 1 - into(subtitleOrder) * (1 - outOf(subtitleOrder)),
        lockup: into(lockupIn) * (1 - outOf(lockupOut)),
        logoDrop: 1 - into(lockupIn),
        drift,
      };
    },
    'lower-third': (t, length, motion) => {
      // The plate opens, and the name and then the role come up while it is still opening; out, the role goes first and the plate closes last
      const { into, outOf, drift } = moves(t, length, motion, 1.5);
      return {
        plate: into(0) * (1 - outOf(0)),
        titleY: 1 - into(0.7) * (1 - outOf(0.7)),
        subtitleY: 1 - into(1.5) * (1 - outOf(1.5)),
        drift,
      };
    },
  };
}
