// Where a page or an asset belongs (RFC 0001 §3): `"context": "surface=mobile"` or a list, written as `--context` writes it. No scope means every
// context. One file for reading it and for judging it, so blazon check and the brand book agree.

/** The modifiers of the resolver as far as a scope needs them; `ParsedTokens.modifiers` is this. */
export type ScopeModifiers = readonly { name: string; contexts: readonly string[] }[];

export interface ContextScope {
  /** `modifier=name` entries, each once; absent when the value states none that stands */
  scope?: string[];
  /** One message per mistake */
  errors: string[];
}

const SHAPE = 'context must be "modifier=name", such as "surface=mobile", or a list of them';

/**
 * The scope a sidecar or a page's front matter states. An entry that names a modifier or context the brand does not have is left out and said, so a
 * scope with nothing left hides nothing. With `modifiers` undefined the names are not checked, for a reader that has no resolver to check them against.
 */
export function readContextScope(value: unknown, modifiers: ScopeModifiers | undefined): ContextScope {
  if (value === undefined) return { errors: [] };
  const entries: unknown[] = Array.isArray(value) ? value : [value];
  if (entries.length === 0) return { errors: [`${SHAPE}; got an empty list`] };
  const known = modifiers?.flatMap((m) => m.contexts.map((name) => `${m.name}=${name}`));
  const scope: string[] = [];
  const errors: string[] = [];
  for (const entry of entries) {
    if (typeof entry !== 'string' || !/^[^=]+=.+$/.test(entry)) errors.push(`${SHAPE}; got ${JSON.stringify(entry)}`);
    else if (known && !known.includes(entry)) errors.push(`context "${entry}" is not one of this brand's: ${known.length > 0 ? known.join(', ') : 'it has no resolver modifiers'}`);
    else if (!scope.includes(entry)) scope.push(entry);
  }
  return { ...(scope.length > 0 && { scope }), errors };
}

/**
 * Whether something with `scope` shows under the chosen contexts (`modifier` to context, the defaults included): for every modifier the scope names,
 * the chosen context is one of those named.
 */
export function inScope(scope: readonly string[] | undefined, chosen: Readonly<Record<string, string | undefined>>): boolean {
  if (!scope?.length) return true;
  const modifiers = new Set(scope.map((entry) => entry.slice(0, entry.indexOf('='))));
  return [...modifiers].every((modifier) => scope.includes(`${modifier}=${chosen[modifier]}`));
}
