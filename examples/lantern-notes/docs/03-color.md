---
title: Color
order: 3
group: System
cover: canvas
description: Six colors in a light and a dark theme. Most of any screen is paper or ink, and Glow is used sparingly.
section: color
---

## The palette

- **Paper** `#FBF6EA` and **Parchment** `#D9CCAE`: the page and the canvas in the light theme.
- **Ink** `#1D2233` and **Slate** `#4B5468`: text and rules in the light theme. Ink is also the page of the dark theme.
- **Night** `#11141F`: the canvas in the dark theme.
- **Glow** `#F0A030`: the one warm color, for actions and the flame in the mark.

<!-- blazon:tokens color.base color.ink color.signal -->

## Proportion

Aim for about 70 percent paper and parchment, 20 percent ink and slate, and 10 percent Glow. Glow is never body text: it is too light to read on Paper. Put Ink on top of it when a label sits on Glow.

## Contrast pairs

The text tokens declare the pairs that must pass, and `blazon check` tests them in both themes.

| Text | On | Level |
|---|---|---|
| Ink | Paper, Parchment | AAA |
| Slate | Paper, Parchment | AA |
| Ink | Glow | AAA |
| Paper | Ink, Night (dark theme) | AAA |
| Parchment | Ink, Night (dark theme) | AA |

<!-- blazon:tokens text surface -->

## Dark theme

The dark theme swaps the surfaces. The page becomes Ink, the canvas becomes Night, and text becomes Paper. Parchment takes the role of muted text. Glow stays the same in both themes.
