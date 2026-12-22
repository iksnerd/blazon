const COMMENT = /\/\*[\s\S]*?\*\//g;
const RULE = /([^{}]*)\{([^{}]*)\}/g;

/** Every innermost `selector { body }` rule of a stylesheet, comments removed, in the order written. */
export function* cssRules(css: string): Generator<{ selector: string; body: string }> {
  for (const rule of css.replace(COMMENT, '').matchAll(RULE)) {
    // The text before `{` may start with statements such as `@import ...;`: the selector is what follows the last one
    yield { selector: rule[1]!.split(';').pop()!.trim(), body: rule[2]! };
  }
}
