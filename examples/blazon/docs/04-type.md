---
title: Type
order: 4
group: System
cover: canvas
description: Big Shoulders Display for headlines, IBM Plex Sans for reading, IBM Plex Mono for labels, values and code.
section: typography
---

## Display

Big Shoulders Display, heavy and condensed, drawn from Chicago's industrial signage. Headlines only, set tight (`type.display`, `type.h1`, `type.h2`, `type.subhead`).

<!-- blazon:tokens font.family -->

## Reading

IBM Plex Sans for anything longer than a headline (`type.h3`, `type.body`, `type.small`). Plex has an engineering lineage, and it reads that way.

## Labels

IBM Plex Mono at 12/16px in capitals with wide tracking (`type.label`), for part numbers, token paths and values.

## Code

IBM Plex Mono at 14/20px, as typed and with no tracking (`type.code`), for commands, file excerpts and code in running text. It is never set in capitals, because a command has to be copied exactly.

Function names in code are set in the semibold weight (`font.weight.semibold`, 600) and take the `syntax` colors (see the [color page](03-color.md)).

This starter loads Plex Mono from two files in the folder, `fonts/IBMPlexMono-Regular-latin.woff2` and `fonts/IBMPlexMono-SemiBold-latin.woff2`, to show how a brand carries its own font. They are the Latin subsets of IBM Plex Mono Regular and SemiBold from the `@fontsource/ibm-plex-mono` package, under the SIL Open Font License 1.1 (`fonts/OFL.txt`). A brand replaces them with its own licensed files and lists them in `fonts` in `blazon.json`.

## Scale

Every text style is a token, so the build can check it and the code can use it.

<!-- blazon:tokens type -->

## Scale at actual size

Each style as its token sets it, at its real size, line height and tracking.

<style>
:root{--sp-hair:1px solid #54585D}

.sp-type{display:grid;grid-template-columns:160px minmax(0,1fr);align-items:baseline;gap:16px;padding:16px 0;border-bottom:var(--sp-hair)}

.sp-type>span{overflow-x:auto}

@media (max-width:600px){.sp-type{grid-template-columns:minmax(0,1fr);gap:8px}}

.sp-type code{font:400 12px/1.333 var(--blazon-font-mono);letter-spacing:0.08em}

.sp-type code{color:var(--blazon-muted)}

</style>
<div><div class="sp-type"><code>type.display</code><span style="font:800 96px/0.917 var(--blazon-font-display);letter-spacing:-0.01em">Display</span></div><div class="sp-type"><code>type.h1</code><span style="font:800 64px/1.0 var(--blazon-font-display);letter-spacing:0em">Heading one</span></div><div class="sp-type"><code>type.h2</code><span style="font:800 40px/1.1 var(--blazon-font-display);letter-spacing:0em">Heading two</span></div><div class="sp-type"><code>type.subhead</code><span style="font:800 32px/1.125 var(--blazon-font-display);letter-spacing:0em">Subhead</span></div><div class="sp-type"><code>type.h3</code><span style="font:600 24px/1.333 var(--blazon-font-body);letter-spacing:0em">Heading three</span></div><div class="sp-type"><code>type.body</code><span style="font:400 16px/1.5 var(--blazon-font-body);letter-spacing:0em">Body text is set in IBM Plex Sans at sixteen pixels.</span></div><div class="sp-type"><code>type.small</code><span style="font:400 14px/1.429 var(--blazon-font-body);letter-spacing:0em">Small text is set at fourteen pixels.</span></div><div class="sp-type"><code>type.label</code><span style="font:400 12px/1.333 var(--blazon-font-mono);letter-spacing:0.08em;text-transform:uppercase">Part number</span></div><div class="sp-type"><code>type.code</code><span style="font:400 14px/1.429 var(--blazon-font-mono);letter-spacing:0em">blazon check ./brand</span></div></div>
