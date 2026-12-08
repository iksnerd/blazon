---
name: blazon-from-url
description: Starts a blazon brand book from a company's live website. Runs blazon init with --from, fills what it misses (a logo in a nav bar, fonts, button style, the tone of the copy, legal text) by reading the rendered page in a browser, replaces the starter's own identity, and writes pages that state only what the site shows. Use when someone gives a URL and asks for a brand book, a look or design tokens from the site.
---

# From a website to a brand book

The site is evidence, not approval. Read it, write each value with where it came from, and leave every decision for the brand owner. The result is an ordinary brand book: the `blazon` skill and `docs/manual/index.md` cover working on it afterwards.

## Rules

- Every value read from a site is marked `needs-review`. Only a person clears it. Never write `status: ok`, `by` or `at`.
- A page states only what the site shows, and names the source of each claim: a custom property, a computed style, a copy sample. A decision the site does not make (clear space, minimum logo size, a dark theme, motion) is an open question, not a value.
- Read only: no login, no form submitted, no dialog opened. A public page is fine to read; nothing about the person's own company goes into the brand.

## 1. Read the site with blazon

Use Node 24 and an installed `@iksnerd/blazon` (a bare `npx blazon` runs an unrelated package). In a new folder or repository:

```bash
blazon init brand --from https://www.example.com --yes
```

It reads the page and its stylesheets for brand colors, the body and heading fonts, a logo, the title and the description. It prints a `!` line for each thing it did not find; those lines are the work left. `init` keeps a folder that already holds the starter, so start in a new one.

**"unable to verify the first certificate"** means the server sends its certificate without the intermediate: browsers fetch it, Node does not. Do not turn verification off. Read the `CA Issuers` URL from the certificate (`openssl s_client`, then `openssl x509 -noout -text`), download that file, convert it to PEM, and run the same command with `NODE_EXTRA_CA_CERTS` pointing at it. Nothing is written on this failure, so run it again in the same folder.

## 2. Keep only the brand's colors

Sites built on a CSS framework export its default palette (blue, indigo, red, teal) beside the brand's own primary and secondary. The defaults are not brand colors. Keep what the site's own design uses, and say which you left out.

## 3. Fill the gaps in a browser

Use a Chrome DevTools MCP server, read-only, with scripts that return computed values and never a guess from a screenshot. If one server says its profile is already running, use another; do not retry the locked one.

| Need | Read |
|---|---|
| Custom properties | the stylesheet rules for `:root` whose names start with two dashes |
| Type | computed `fontFamily`, `fontSize`, `lineHeight`, `fontWeight`, `color` of `body`, `h1` to `h3`, a paragraph |
| Fonts loaded | `document.fonts`: the weights, and any icon font |
| Buttons | computed `backgroundImage` (a gradient reads back as a transparent `backgroundColor`), `color`, `borderRadius`, `padding`, `textTransform` |
| Logo | `img` and `svg` inside `header` and `nav`: `currentSrc`, `alt`. A page with no `header` keeps it in `nav` |
| Surfaces | the background of each section and container class |
| Voice | paragraphs of 40 or more characters, CTA and nav texts, the `lang` of the page, the pages the nav links to (fetch them from the page: same-origin GET) |
| Legal text | the footer: registration numbers, disclaimers, a worked financial example |

## 4. Wire what blazon missed

- **Logo.** Download the SVG to `assets/logos/`, set `logo.onLight` in `blazon.json`, and write a sidecar next to it with a description, `background` and a `review` of `needs-review`. List the SVG's fills: white or a gradient can vanish on the brand's own surfaces, and `blazon check` says so. A site with one logo has no `onDark`: say it.
- **Fonts.** For a family blazon has no stylesheet for, add its Google Fonts URL to `fonts` in `blazon.json` with the weights the site loads. A family that is not on Google Fonts needs files and a license: ask.

## 5. Replace the starter's identity

`init` copies blazon's own brand: its surfaces, pigments, shadows, a dark theme and its type scale. Prose alone leaves a book that shows blazon. Replace tokens first, then pages, then assets and `blazon.json`, and run `blazon check` after each group.

- Colors and the type scale come from what you read. Semantic roles alias them.
- Delete what the site gives no evidence for (a dark theme, motion, social formats, diagrams, icons, a code palette), and remove it from `blazon.resolver.json` and the `sections` in `blazon.json`.
- Run `blazon can` for the pair the site really uses. When it fails AA (white on a bright orange often does), document the site's pair as a gap, put the passing pair in a token marked `needs-review`, and ask the owner. Do not fix the brand silently.

## 6. Pages

One page per decision the site makes, each quoting its evidence: what the company says it is, logo, color with the contrast of each pair, type, shape and buttons, layout, voice (language, form of address, how a CTA, a number and a disclosure are written), and open questions. A regulated business shows its registration and a worked example in the footer: record that as a rule for any application. Use directives in pages, never a copied hex.

## 7. Verify

Run `blazon check` (plain output; `--severity` works only with `--json`), then `blazon build` with `--no-plugins`. Done means 0 errors and every warning left is a review flag, a logo-contrast finding or a question for the owner. A passing check does not mean the book is good: the starter passes too. Report what was read from where, what was left out, what fails AA, and what the owner must confirm.
