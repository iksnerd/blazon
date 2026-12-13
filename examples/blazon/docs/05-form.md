---
title: Form and motion
order: 5
group: System
cover: canvas
description: Square cuts, 2px rules, three hard shadows and keys that seat like a machine part.
section: motion
---

## Shape

- Panels and covers are cut square (`radius.none`); inputs and buttons get a 2px hairline (`radius.hairline`). There is no corner between the two and none past the hairline.
- Structure is drawn with a 2px rule (`border.rule`); secondary dividers with a 1px hairline (`border.hairline`). The rule is Graphite in light and Zinc in dark, 5.14:1 on the Graphite page, so a control's edge stays above 3:1. The hairline is Steel in both themes, 2.30:1 on Graphite in dark: it divides and does not bound a control.
- A part filled with Signal Orange, such as the primary key, has its own edge, `border.onSignal`: a 2px rule in `rule.onSignal`, Graphite in both themes. It reaches 5.29:1 on the orange, where the Zinc rule of dark reaches only 1.03:1.

<!-- blazon:tokens radius border -->

## Depth

Depth is a hard offset, never blurred and never translucent. In light, `shadow.plate` and `shadow.shim` are Graphite; in dark they are Carbon, the darkest color of the brand, and `shadow.recess` is Zinc. There are three:

- `shadow.plate`, 4px: a part raised off the panel, like a plate bolted onto it. A key at rest, or a card under the pointer.
- `shadow.shim`, 2px: a key under the pointer, seated halfway into its plate.
- `shadow.recess`, 2px inset: a well cut into the panel, such as an input or the rail that holds tabs.

No other shadow is used. A raised part is never deeper than `shadow.plate`.

### Shadows in dark

A shadow is darker than the part it falls on. A Graphite shadow is not there on a Graphite page. A light one, Zinc or Steel, reads as a second edge or a glow, not as depth. So in dark `shadow.plate` and `shadow.shim` are Carbon, the one ink darker than the Graphite page. Each keeps its offset; only its color changes. `shadow.recess` stays Zinc: it is a well cut into the panel, not a raised plate.

| Plate color | On the Graphite page |
|---|---|
| Graphite, as in light | 1.00:1 |
| Carbon, darker than the page | 1.15:1 |
| Steel | 2.30:1 |
| Zinc | 5.14:1 |

- Carbon is the only brand color darker than Graphite. Black would be darker still, but it is not a brand color.
- The plate is faint by design: it is a dark offset, not an outline. The key's edge (`border.rule`, Zinc in dark) is what marks where the key ends, and the key's travel is still the difference between two offsets.
- On a Carbon surface, such as the canvas or a code plate's header, the Carbon plate has no contrast (1.00:1). A key there is marked by its edge and its lighter Graphite face, and it still travels the same distances.
- The primary key stands on the same Carbon plate; its Graphite edge, not an orange shadow, marks where its face ends.

<!-- blazon:tokens shadow -->

<style>
:root{--sp-rule:2px solid var(--blazon-border);--sp-hair:1px solid #54585D;--sp-edge-signal:2px solid #1E1F21;--sp-plate:4px 4px 0 0 #1E1F21;--sp-shim:2px 2px 0 0 #1E1F21;--sp-recess:inset 2px 2px 0 0 #1E1F21}

.dark{--sp-plate:4px 4px 0 0 #101113;--sp-shim:2px 2px 0 0 #101113;--sp-recess:inset 2px 2px 0 0 #8C9096}

.sp-stage{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,110px),1fr));gap:24px;align-items:start;padding:clamp(16px,4vw,32px);background:var(--blazon-bg);border:var(--sp-rule);margin:16px 0}

.sp-item{display:flex;flex-direction:column;gap:12px;align-items:flex-start}

.sp-item>code{font:400 12px/1.333 var(--blazon-font-mono);letter-spacing:0.08em;color:var(--blazon-muted)}

.sp-plate{width:96px;height:64px;background:var(--blazon-canvas);border:var(--sp-rule)}

.sp-key{font:400 12px/1.333 var(--blazon-font-mono);letter-spacing:0.08em;text-transform:uppercase;padding:8px 16px;background:var(--blazon-accent);color:var(--blazon-accent-text);border:var(--sp-edge-signal);border-radius:2px;box-shadow:var(--sp-plate);cursor:pointer;transition:transform 120ms cubic-bezier(0.2, 0, 0, 1),box-shadow 120ms cubic-bezier(0.2, 0, 0, 1)}

.sp-key:hover,.sp-key.sp-hover{box-shadow:var(--sp-shim);transform:translate(calc(4px - 2px),calc(4px - 2px))}

.sp-key:active,.sp-key.sp-pressed{box-shadow:none;transform:translate(4px,4px)}

.sp-key:disabled{background:var(--blazon-canvas);color:var(--blazon-muted);border:var(--sp-hair);box-shadow:none;transform:none;cursor:not-allowed}

.sp-track{position:relative;width:100%;max-width:320px;box-sizing:border-box;height:32px;border:var(--sp-rule);background:var(--blazon-canvas)}

.sp-track>i{position:absolute;top:0;left:0;width:32px;height:28px;background:var(--blazon-accent);border-right:var(--sp-edge-signal);transition:left var(--sp-time) cubic-bezier(0.2, 0, 0, 1)}

.sp-track:hover>i{left:calc(100% - 32px)}

@media (prefers-reduced-motion:reduce){.sp-key,.sp-track>i{transition:none}}

</style>
<div class="sp-stage"><div class="sp-item"><div class="sp-plate" style="box-shadow:var(--sp-plate)"></div><code>shadow.plate</code></div><div class="sp-item"><div class="sp-plate" style="box-shadow:var(--sp-shim)"></div><code>shadow.shim</code></div><div class="sp-item"><div class="sp-plate" style="box-shadow:var(--sp-recess)"></div><code>shadow.recess</code></div></div>

## Spacing

A 4px module: 4, 8, 12, 16, 24, 32, 48, 64 (`space.*`).

## Motion

Fast start, hard stop (`motion.easing.mechanical`): 120ms for toggles and presses, 200ms for panels and menus.

<!-- blazon:tokens motion -->

Hover the tracks. The orange block travels the full width on the same easing, once in `motion.duration.snap` and once in `motion.duration.move`. It starts fast and stops hard.

<div class="sp-stage"><div class="sp-item"><div class="sp-track" style="--sp-time:120ms"><i></i></div><code>motion.duration.snap, 120ms</code></div><div class="sp-item"><div class="sp-track" style="--sp-time:200ms"><i></i></div><code>motion.duration.move, 200ms</code></div><div class="sp-item"><svg width="96" height="96" viewBox="-4 -4 108 108" role="img" aria-label="Curve of cubic-bezier(0.2, 0, 0, 1)" style="overflow:visible"><rect width="100" height="100" fill="none" style="stroke:#54585D" stroke-width="1"/><path d="M0 100C20 100 0 0 100 0" fill="none" style="stroke:var(--blazon-border)" stroke-width="2" stroke-linecap="square"/></svg><code>motion.easing.mechanical</code></div></div>

## Keys

A button or a tab is a key: it stands on `shadow.plate` and travels into it.

| State | Shadow | Moved by |
|---|---|---|
| At rest | `shadow.plate` | nothing |
| Under the pointer | `shadow.shim` | the plate's offset less the shim's: 2px right and 2px down |
| Pressed, or the active tab | none | the plate's whole offset: 4px right and 4px down |
| Disabled | none | nothing |

- The face ends where its shadow was, so the travel is always the difference between two shadow offsets. It has no token of its own. In CSS it is `calc(4px - 2px)` under the pointer and `4px` pressed, and the same for `y`.
- Each move takes `motion.duration.snap` with `motion.easing.mechanical`: a press is a toggle, and the key seats like a machine part.
- The fill, text and edge stay as they are. Signal Orange has no hover or pressed shade (see the [color page](03-color.md)).
- With reduced motion set, each state is a hard cut: the key changes shadow and position at once.

The first three keys below are held in each state. The fourth is live: move the pointer onto it and press it. The fifth is disabled.

<div class="sp-stage"><div class="sp-item"><button class="sp-key" type="button" tabindex="-1">At rest</button><code>shadow.plate</code></div><div class="sp-item"><button class="sp-key sp-hover" type="button" tabindex="-1">Hover</button><code>shadow.shim</code></div><div class="sp-item"><button class="sp-key sp-pressed" type="button" tabindex="-1">Pressed</button><code>no shadow</code></div><div class="sp-item"><button class="sp-key" type="button">Live</button><code>try it</code></div><div class="sp-item"><button class="sp-key" type="button" disabled>Disabled</button><code>no shadow</code></div></div>

## Animating the mark and icons

There are no animation files in this book yet. These rules apply to any animation made from the mark and the icons, and they use only the motion tokens above.

- A part appears as a hard cut, not a fade or a blur.
- Use the motion tokens above as the interface does: `motion.duration.move` for panels and `motion.duration.snap` for toggles and presses, both with `motion.easing.mechanical`.
- Do not move, scale or recolor the fold while the mark is shown, and do not animate the clear space.
- Do not fade, blur or grow a shadow. A shadow changes only as a key travels into it, and a panel's shadow appears or disappears with the panel.
- With reduced motion set, show the finished mark and the icon's end state at once.
