---
name: blazon-moodboard
description: Turns inspiration images (a moodboard) into a blazon brand book, with a surface context per image set when a landing page and an app or dashboard should look different. Every value is marked for review. Use when someone gives images and asks for a brand, a look or design tokens from them. Not for editing a brand book without images (the blazon skill).
---

# From a moodboard to a brand book

The images are evidence, not assets. Read what they share, write it as tokens with the reason next to each value, and leave every decision for a person to confirm. The result is an ordinary brand book: the `blazon` skill and `docs/manual/index.md` cover working on it afterwards.

## 1. Sort the images

Ask which surface each image is for when the person has not said. A surface is a place the product shows itself with its own look: `landing` (the marketing site), `app` (the signed-in product or dashboard), `docs`. One set of images for the whole product means one surface and no surface context.

Never copy an inspiration image into the brand book's `assets/`, and never trace a logo, mascot or illustration from one: they belong to someone else. Keep the images outside the brand book, or in a folder the brand book's `.gitignore` lists.

## 2. Read each set

For every set, write down what most images agree on, and which images say so. Read only what an image shows:

| Read | As | Note |
|---|---|---|
| Background, text and surface colors | hex values | The large areas first. Name a color by its role (background, text, accent), not by the image |
| The one or two accent colors | hex values | What buttons, links and highlights use. A photo's sky is not an accent. When the images use a set of equal colors (a spectrum, flat print inks), keep one as the signal and the rest as primitives for charts and illustration |
| Light or dark ground | which most images sit on | Mostly dark grounds: make `dark` the `default` of the `theme` modifier, so the main output is dark and light is the context |
| Texture and effects | gradients, glow, grain, halftone | Blazon has tokens for colors, not for a texture. Record one in the color page's text, and a gradient as a `gradient` token only when a component will use it |
| Type character | words: serif or sans, geometric or humanist, condensed or wide, weight contrast | Do not name a font from an image. Pick an openly licensed family with that character (step 3). A second script in the images (Japanese with Latin) needs a family that covers it, or a `locale` context with its own family ([chapter 4](https://github.com/iksnerd/blazon/blob/main/docs/manual/04-contexts.md)) |
| Scale and density | the ratio between headline and body, how much space around blocks | A landing page usually has a larger scale and more space than a dashboard |
| Shape | corner radius, border weight, shadow or flat | |
| Tone | three to five adjectives | They become the principles and voice pages |

When the sets disagree on something, it belongs to one surface. When they agree, it belongs to the base.

## 3. Start the brand book

1. `blazon init <folder>` copies the starter with its pages, fonts, dark theme and resolver. Use it for more than one surface. `blazon init <folder> --minimal` gives four token files, the logo and the config, with no pages and no resolver: without a resolver every file in `tokens/` loads into the base, so a surface file would too.
2. Replace the starter's colors in `tokens/colors.json` with what all sets share: a neutral ramp for backgrounds and text, the accent, and the status colors if the images show any. Keep the starter's semantic names (`surface.background`, `text.primary`, `interactive.primary`) and point them at the new primitives with aliases, so the theme roles in `blazon.json` still find them. Renaming a primitive group means rewriting every alias to it in `tokens/`, `pairs` rules that name the old group (`{color.signal.*}`) and the directives in `docs/` (`directive-invalid` names each one). The starter's `syntax` group (code highlighting) aliases the old pigments too: give it colors that pass on both grounds.
3. Mark every value you wrote from an image with a `review` under `$extensions["dev.blazon"]`, on the token or on its group for a whole ramp: `{ "status": "needs-review", "note": "Read from moodboard images 2 and 5 (landing) on <date>. A person confirms it." }`. Never set `status: ok`, `by` or `at`.
4. Fonts: replace `font.family.display` and `font.family.body` in `tokens/typography.json` with families that match the type character and that you can name a license for (Google Fonts lists one per family). Record `source`, `license` and `licenseUrl` under `font` in `dev.blazon`, as the starter does, and add the stylesheet to `fonts` in `blazon.json`. `blazon fonts` lists what the brand loads.
5. Radius, borders and shadows go in `tokens/form.json`; spacing in `tokens/spacing.json`.
6. Leave the starter's logo in place and say the brand needs its own: `starter-logo-unchanged` keeps saying so until a person adds one. The new colors can also make the starter logo fail (`logo-contrast-insufficient`); that clears with the real logo.
7. Rewrite `docs/01-principles.md` and `docs/11-voice.md` from the tone words, and `docs/03-color.md` and `docs/04-type.md` to say why each choice was made. Show values with directives such as `<!-- blazon:tokens color -->`, never a hex in the text.

## 4. Add a context per surface

Skip this with one surface. With several, the default is the surface the brand book is mostly about, usually the product (`app`). Give each other surface a context of a `surface` modifier in `blazon.resolver.json`. A landing page whose headings are a serif while the app keeps a sans is the common case:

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

`tokens/surface/landing.json` holds only what that surface changes, each token written again with its `$value` and a review note naming the images. Change the token the styles share, not the styles: setting `font.family.display` to the serif there changes every heading style built on it, and the app keeps its own. A context may list several files, so a surface that is always dark loads the dark theme first and adds its own changes on top. The CSS puts it under `[data-surface="landing"]`; `contextSelectors` in `blazon.json` changes that.

Where `surface` goes in `resolutionOrder` depends on what it changes. Blazon does not compile combinations: `theme.css` writes one block per context in resolution order, and the later block wins where two set the same variable.

- A surface that changes only form (type, scale, spacing, radius) goes after the base set and before `theme`, so it follows the visitor's light or dark choice.
- A surface that fixes its own colors (always dark, as above) goes last, after `theme`, so its colors hold whichever theme is chosen.
- A surface whose colors follow light and dark both would need the pair checked together, which blazon does not do. Keep such a surface's colors in the base and the `theme` context.

## 5. Check it

1. `blazon check --json --severity warning` from the brand folder. It runs the checks in every context and tags a finding with its context (`surface=app`). Fix each error; `review-pending` warnings are expected until a person confirms the values.
2. `blazon can <fg> <bg>` for every text and accent pair you chose, with `--theme dark` for the dark context and `--context surface=landing` for a surface. `--role ui` judges a border or focus ring at 3:1. `blazon get <path> --context surface=landing` shows a value as that surface resolves it.
3. When an accent fails as text on the background, keep the color and give it a text role it passes in, or darken it and say so in its review note. Never remove a `pairs` rule to clear a finding.
4. `blazon dev` and look at the book with the images beside it. `blazon build` when the check has no errors.

## 6. Hand it over

Tell the person what you read from which images, which values are guesses (fonts always are), which pairs failed and what you changed, and that `blazon check` lists every value waiting for review. A person confirms a value by setting its review to `ok` with `by` and `at`; `blazon approvals` then prints the fingerprint to record in `value`.
