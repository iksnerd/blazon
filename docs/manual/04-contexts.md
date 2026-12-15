# Contexts

← [Manual index](index.md)

Some values replace each other: Japanese text uses another typeface, a dark theme uses other colors. A context is one such alternative. You declare them in a [DTCG resolver document](https://www.designtokens.org/TR/2025.10/resolver/). You do not need one if nothing in the brand varies.

## The resolver document

By default it is `blazon.resolver.json` in the project folder. Set `resolver` in `blazon.json` to use another path. With one, blazon loads only the token files it names. Without one, blazon loads every file in `tokens/`. A project from `blazon init` has one: the starter's `theme` modifier, with a `light` default and a `dark` context in `tokens/theme/dark.json`. A token file you add to `tokens/` loads only once you list it in `sets`. Deleting the resolver loads every file in `tokens/` again, the dark file included, so remove or move that file with it.

```json
{
  "version": "2025.10",
  "sets": { "base": { "sources": [{ "$ref": "tokens/base.json" }] } },
  "modifiers": {
    "locale": {
      "contexts": {
        "en": [],
        "ja": [{ "$ref": "tokens/locale/ja.json" }]
      },
      "default": "en"
    }
  },
  "resolutionOrder": [{ "$ref": "#/sets/base" }, { "$ref": "#/modifiers/locale" }]
}
```

- **Every modifier needs a `default`.** The defaults make up the main output.
- **Sources merge as DTCG documents.** Groups merge key by key, and a token is replaced whole. A token in a later source that has no `$type` takes the type its group had in an earlier source.
- **To change only what a token says, write the token again with its `$value`.** A fragment with no `$value` is a group, not a token, and replaces the token. Restating a token with the same value and another `$description`, `$deprecated`, extension or alias (pointing at another token that holds the same value) is a change to how it is described or written, not to its value: the context's `tokens.<modifier>.<context>.json` carries it, the brand book shows it with the context chosen, `brand.json` lists it under `metadataChanges`, and the CSS block is unchanged.
- **You write only what changes.** A file such as `tokens/locale/ja.json` can hold just `{ "font": { "family": { "body": { "$value": "Kinto" } } } }`. Every text style that uses that family differs in `ja` too, and blazon finds them for you.
- **A context can leave a token out.** A context that replaces the default's set instead of adding to it, such as a locale with only its own tokens, does not have the default's other tokens. They are in the context's `removed` list in `brand.json`, left out of its `tokens.<modifier>.<context>.json`, and `blazon get`, `can` and `list` with `--theme` treat them as not there. CSS cannot take a custom property away, so the context's CSS block writes nothing for a removed token and the default's value still applies under its selector; `tokens.ts` has no entry for it either. Put a value in the context if the CSS must differ. `blazon check` says so once for each context that removes tokens, as the info finding `context-css-unchanged`: it lists the first five paths and never fails the check.
- **Combinations are compiled only when you declare them.** Japanese and dark at once is not a context of its own unless `combinations` in `blazon.json` lists the two modifiers ([Combinations](#combinations)). Without it, both blocks apply in the browser, and where they set the same variable the CSS cascade decides. The brand book with two contexts chosen shows each token with every change either makes, a value from one and a description from the other.
- **The check runs in every context.** A finding that only occurs in one is tagged with it.

## Combinations

A `product` context cannot carry values that differ between light and dark if blazon only resolves one modifier at a time. To compile a pair, list the modifiers in `blazon.json`:

```json
{ "combinations": [["theme", "product"]] }
```

- **Each list names at least two different modifiers of the resolver.** A list with fewer than two, a repeated name, or a name that is not a modifier is a `config-invalid` error on `combinations[n]`.
- **blazon resolves every choice of one non-default context from each listed modifier together**, in the resolver's own order. With `theme` (`light`, `dark`) and `product` (`web`, `mobile`, `landing`), where `web` is the default, that is `dark` with `mobile` and `dark` with `landing`. A default context adds nothing to the defaults, so a choice that includes one is just the other contexts' own block.
- **Each choice gets one extra block in `theme.css`**, after every single-context block, selected by all the attributes at once: `[data-theme="dark"][data-product="mobile"]`. Each part comes from that modifier's own `contextSelectors` entry. The block has more specificity than either block alone, so the order of blocks does not decide.
- **The block holds only the tokens whose value differs from what the single-context blocks give when they all apply.** A combination that changes nothing writes no block.
- **Only the CSS block is new.** `tokens.ts`, `tokens.json`, the per-context DTCG files, `brand.json`, `blazon check` and the brand book do not know about combinations.
- **The read commands do.** Repeat `--context`, once per modifier: `blazon get color.cta --context theme=dark --context product=mobile`. The combination must be declared; otherwise the command exits 2 and says so. Two values for one modifier exit 2.

## Reading a context

`blazon can`, `get`, `list` and `contrast` answer for the default tokens unless you name a context. `--context <modifier>=<name>` names one context of any modifier: `blazon can text.primary surface.canvas --context surface=landing` judges the pair as the `landing` context of a `surface` modifier resolves it. `--theme dark` is the same as `--context theme=dark`; give one of the two, not both.

```
blazon get surface.canvas --context surface=landing
blazon list color --context locale=ja --json
```

- **One context per modifier.** Repeat `--context` to ask about a [combination](#combinations) the brand declares, such as `--context theme=dark --context product=mobile`; the answer's `context` is `theme=dark,product=mobile`. Two values for the same modifier, or a combination the brand did not declare, exit 2.
- **An unknown modifier or context exits 2.** The message lists every valid `modifier=name` pair. A value with no `=`, or with nothing on one side of it, exits 2 too.
- **The answer names the context.** `--json` carries `context` (`surface=landing`), and also `theme` when the context is one of the `theme` modifier. `blazon list` adds `contexts`: every `modifier=name` pair the brand has, defaults included, like `themes`.
- **The MCP tools take it as `context`.** `can_use`, `get_token`, `list_tokens` and `measure_contrast` accept `context` as the same string, not together with `theme`.

## What blazon writes

| Output | Contains |
|---|---|
| `theme.css` | The default context under `cssSelector`, then one block per other context, holding only the tokens it changes |
| `tokens.ts` | `tokens` for the default context, and `contexts.<modifier>.<name>` for the overrides, each a flat map of token path to value |
| `tokens.<modifier>.<context>.json` | A complete DTCG file for that context |
| The brand book | A picker per modifier in the top bar, and in the menu on a phone: tabs for a modifier with two to four contexts, a select for more. The modifier's `description` is its tooltip. A `theme` modifier with a `light` and a `dark` context has none: the light and dark switch picks it ([theme roles](07-theme-and-config.md#theme-roles)) |

The selector of each context block comes from `contextSelectors` in `blazon.json` ([every option](07-theme-and-config.md#every-option)): a selector per modifier, with `{context}` as the placeholder. The defaults are `:lang({context})` for a modifier named `locale`, and `[data-<modifier>="{context}"]` for any other. A `theme` modifier with a `dark` context therefore writes `[data-theme="dark"] { ... }`.

`theme.css` writes the blocks in the order `resolutionOrder` names the modifiers, each modifier's contexts in the order it lists them. Two blocks of the same specificity that set one variable are decided by the CSS cascade, so the later block wins when both apply to a page. A combination that is not declared in `combinations` is decided by this order.

## Surfaces

A product whose landing page looks different from its app is one brand with two surfaces, modelled as a modifier. The app is usually the default and needs no file. The landing context holds only what it changes. A context may list several files, so a landing page that is always dark loads the dark theme first:

```json
"surface": {
  "description": "App is the default. Landing is always dark, with serif headings and a larger scale.",
  "contexts": {
    "app": [],
    "landing": [{ "$ref": "tokens/theme/dark.json" }, { "$ref": "tokens/surface/landing.json" }]
  },
  "default": "app"
}
```

- **Change the shared token, not the styles.** Setting `font.family.display` to a serif in the landing context changes every heading style built on it, and the app keeps its own.
- **Where `surface` goes in `resolutionOrder` depends on what it changes.** A surface that changes only form (type, scale, spacing, radius) goes before `theme`, so it follows the visitor's light or dark choice. A surface that sets its own colors goes after `theme`, so its block comes later in `theme.css` and its colors hold whichever theme is chosen.
- **A page selects it with an attribute.** `<html data-surface="landing">` with `theme.css` loaded gives the landing values. `blazon can` and `get` judge it with `--context surface=landing`.

`blazon check` runs every rule in each context. It does not check a surface and a theme together, even a declared combination, so a surface whose colors must follow light and dark both is better kept to form, with its colors in the base and the `theme` context.

## When the resolver document is wrong

Problems are `resolver-invalid` errors, not crashes. The message names the problem:

| Message starts | Cause |
|---|---|
| `resolver <path> does not exist` | `resolver` in `blazon.json` points at a missing file |
| `version must be "2025.10"` | Wrong or missing `version` |
| `resolutionOrder is required and must be an array` | No `resolutionOrder` |
| `modifier "x" needs a "default" context` | A modifier has no `default`. Blazon compiles the defaults as its main tokens |
| `modifier "x" default "y" is not one of its contexts` | The `default` names a context that is not declared |
| `modifier "x" has no contexts` | An empty modifier |
| `modifier "x" must declare "contexts"` | The modifier has no `contexts` object |
| `modifier name "x" is not allowed`, `context of modifier ... name "x" is not allowed` | A modifier, context or inline item name with a character other than letters, digits, `_` and `-`. The names go into file names, selectors and comments |
| `inline resolutionOrder name "x" is already a declared set or modifier` | An inline item reuses the name of a set or modifier |
| `resolutionOrder points at ..., which does not exist` | A `$ref` that matches no set or modifier |
| `a source points at ..., which does not exist` | A token file that is not there |
| `a source points at ...; sources cannot reference modifiers` | A source refers to `#/modifiers/...` |
| `a source points at ...; blazon reads whole token files and #/sets/ references only` | A `$ref` with a JSON pointer inside a file |
| `a source points at ..., which is outside the project` | A path that leaves the project folder, by `..` or by an absolute path |
| `sets reference each other in a circular chain` | Two sets include each other |
