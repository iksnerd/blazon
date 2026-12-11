---
name: blazon-from-url
description: Starts a blazon brand book from a company's live website. Runs blazon init with --from, fills what it misses (a logo in a nav bar, fonts, button style, the tone of the copy, legal text) by reading the rendered page in a browser, replaces the starter's own identity, and writes pages that state only what the site shows. Use when someone gives a URL and asks for a brand book, a look or design tokens from the site.
---

# From a website to a brand book

The site is the source of truth. Read it, write each value with where it came from, and derive what it leaves out. The result is an ordinary brand book: the `blazon` skill and `docs/manual/index.md` cover working on it afterwards.

## Rules

- The site is the source of truth, so once you have read the page, replace the `needs-review` marks `blazon init --from` writes with the `source` record below. Each token and sidecar records its `source`: the `doc` (the site and the date read) and the `locator` (a custom property, a selector and property, a copy sample).
- Where the site is silent, derive the value from what it does show, get creative, and say so: the `doc` of its `source` starts with `Derived:` and gives the rule. A page states only what the site shows or what a named rule derives. A guess from a screenshot is neither.
- Read only: no login, no form submitted, no dialog opened. A public page is fine to read; nothing about the person's own company goes into the brand.

## 1. Read the site with blazon

Use Node 24 and an installed `@iksnerd/blazon` (a bare `npx blazon` runs an unrelated package). In a new folder or repository:

```bash
blazon init brand --from https://www.example.com --yes
```

It reads the page and its stylesheets for brand colors, the body and heading fonts, a logo, the title and the description. It prints a `!` line for each thing it did not find; those lines are the work left. `init` keeps a folder that already holds the starter, so start in a new one.

**"unable to verify the first certificate"** means the server sends its certificate without the intermediate: browsers fetch it, Node does not. Node's own hint to use the system store does not add a missing intermediate. Do not turn verification off. Read the `CA Issuers` URL from the certificate (`openssl s_client`, then `openssl x509 -noout -text`), download that file, convert it to PEM, and run the same command with `NODE_EXTRA_CA_CERTS` pointing at it. Nothing is written on this failure, so run it again in the same folder.

## 2. Keep only the brand's colors

Sites built on a CSS framework export its default palette (blue, indigo, red, teal) beside the brand's own primary and secondary. The defaults are not brand colors. A variable whose value equals the framework's default is not the brand's; one that differs is (a site's blue of `#1257f2` against Bootstrap 4's `#007bff` is its calculator accent). Keep what the site's own design uses, and say which you left out.

## 3. Fill the gaps in a browser

Use a Chrome DevTools MCP server, read-only, with scripts that return computed values and never a guess from a screenshot. If one server says its profile is already running, use another; do not retry the locked one.

| Need | Read |
|---|---|
| Custom properties | the stylesheet rules for `:root` whose names start with two dashes |
| Type | computed `fontFamily`, `fontSize`, `lineHeight`, `fontWeight`, `color` of `body`, `h1` to `h3`, a paragraph |
| Fonts | the `@font-face` rules and `document.fonts`: a family the site hosts itself is the brand's font, and the names at the end of the computed stack (Arial, sans-serif) are fallbacks. Keep the site's family; do not swap in a similar one |
| Buttons | computed `backgroundImage` (a gradient reads back as a transparent `backgroundColor`), `color`, `borderRadius`, `padding`, `textTransform` |
| Logo | `img` and `svg` inside `header` and `nav`: `currentSrc`, `alt`. A page with no `header` keeps it in `nav` |
| Surfaces | every element's background, summed by area, on every page. The footer is often the site's only dark surface, and a home-page read missed it |
| Radii | every distinct computed `borderTopLeftRadius`, with the element class that has it: inputs, cards, panels and buttons differ, and the home page shows few of them. Note too what stays square (sections, navigation, images, footer) and say so in the page. Radius belongs to element classes: never set the brand's global radius to the largest value |
| Spacing | the counts of computed `padding`, `margin` and `gap` values, and the padding of each full-width section. The most used are the scale; a framework's steps fill what the pages never show |
| Voice | paragraphs of 40 or more characters, CTA and nav texts, the `lang` of the page, the pages the nav links to (fetch them from the page: same-origin GET) |
| Legal text | the footer: registration numbers, disclaimers, a worked financial example |

Read the home page and every page the nav links to, not the home page alone. One script does it: load each page in a hidden same-origin `iframe`, wait for it, and tally backgrounds by area, radii by class, and spacing values. Count only elements wider and taller than 8px. A value seen on one page is still the brand's, so record the page in its `source` locator.

## 4. Wire what blazon missed

- **Logo.** Download the SVG to `assets/logos/`, set `logo.onLight` in `blazon.json`, and write a sidecar next to it: `description`, `background`, `clearSpace`, `minSize`, and a `source` with both `doc` and `locator` (a sidecar refuses any other field). Derive the clear space from the room the site leaves around the logo in its bar. A site with one logo has no `onDark`: derive one by changing only the fill of the lettering that vanishes on dark, and say so in its `source`.
- **Fonts.** For a family blazon has no stylesheet for, add its Google Fonts URL to `fonts` in `blazon.json` with the weights the site loads. A family that is not on Google Fonts needs files and a license: ask.

## 5. Replace the starter's identity

`init` copies blazon's own brand: its surfaces, pigments, shadows, a dark theme and its type scale. Prose alone leaves a book that shows blazon. Replace tokens first, then pages, then assets and `blazon.json`, and run `blazon check` after each group.

- Colors and the type scale come from what you read. Semantic roles alias them.
- Derive what the site lacks and a book needs: border colors from the framework the site is built on, a dark theme from its ink as the surface, motion from its button transition, text and gradient from what the page computes. Delete only what has no basis (social formats, diagrams, a code palette), and remove it from `blazon.resolver.json` and the `sections` in `blazon.json`.
- Run `blazon can` for the pair the site really uses. When it fails AA (white on a bright orange often does), write the site's pair and its ratio on the color page, and set the role to a passing color the site already uses elsewhere (its navigation text, say), derived and labelled.

## 6. Pages

One page per decision the site makes, each quoting its evidence: what the company says it is, logo, color with the contrast of each pair, type, shape and buttons, layout, voice (language, form of address, how a CTA, a number and a disclosure are written), and open questions. A regulated business shows its registration and a worked example in the footer: record that as a rule for any application. A site that speaks one way in marketing and another in legal text has two registers: write both. Use directives in pages, never a copied hex.

## 7. More surfaces and languages

A brand varies by place and language: an app is not the website, and a Bulgarian brand may need an English book. Blazon holds each as a context of a modifier in `blazon.resolver.json` (`docs/manual/04-contexts.md`): `surface` with a `web` default and an `app` context, `locale` with the site's `lang` as the default. A context file holds only what changes; blazon finds the text styles that use a changed family. Read the app's store page the same way as the site (screens, description), and the site itself at a phone size (390 by 844) for measured values. A store screenshot is evidence of look, not of a font name or a size: adopt a font only if a source names it, and check an open stand-in for Cyrillic coverage in the Google Fonts stylesheet's subset comments (Barlow has none). Derive what is lacking (touch targets of 44 and 48), and check with `blazon can` and the `--context` flag, one context at a time. The native files of `blazon.platform-tokens` hold the color, dimension, typography, gradient and motion tokens; set its `context` option (`surface=app`) to write the app's context.

## 8. Verify

Run `blazon check` (plain output; `--severity` works only with `--json`), then `blazon build` with `--no-plugins`. Done means 0 errors, no starter-file notes, and every warning left explained. A passing check does not mean the book is good: the starter passes too. Preview it (`blazon preview`, stop the server you started) and look. Report what was read from where, what was derived and by which rule, what fails AA, and where the site disagrees with itself.

Traps: a role under `usage` must be one of text, background, border, icon, illustration, accent or interactive. A logo whose white shape sits on its own gradient still draws a `logo-contrast-insufficient` warning on a white page: the checker cannot see the gradient, so say it on the logo page.
