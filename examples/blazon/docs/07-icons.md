---
title: Icons
order: 7
group: Assets
cover: canvas
section: icons
description: Square cut, drawn with the same 2px rule as the rest of the system.
---

## Drawing

Icons use a 2px stroke in Graphite, the width of `border.rule`, and square corners to match `radius.none`. They are drawn on the 4px module.

## Color

Graphite on Bone or Concrete, Bone on Graphite. Signal Orange marks the one thing that acts, as it does everywhere else in the system.

## Set

Six icons for a brand book or a developer tool: check, warning, arrow-right, download, file and token. Each is 24px square, drawn on the 4px module with the 2px Graphite stroke, square caps and square joins, and no fill. The set is a start: replace it with the brand's own, or add to it.

<!-- blazon:icons icons -->

## On the module

Each icon at 24px and at four times that size. The lines behind the large one are the 4px module.

<style>
:root{--sp-rule:2px solid var(--blazon-border);--sp-hair:1px solid #54585D;--sp-edge-signal:2px solid #1E1F21;--sp-plate:4px 4px 0 0 #1E1F21;--sp-shim:2px 2px 0 0 #1E1F21;--sp-recess:inset 2px 2px 0 0 #1E1F21}

.dark{--sp-plate:4px 4px 0 0 #101113;--sp-shim:2px 2px 0 0 #101113;--sp-recess:inset 2px 2px 0 0 #8C9096}

.sp-icons{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:16px;margin:16px 0}

.sp-cell{border:var(--sp-rule);background:var(--blazon-bg)}

.sp-big{display:flex;justify-content:center;padding:16px;background:var(--blazon-canvas);border-bottom:var(--sp-hair)}

.sp-frame{width:96px;height:96px;outline:var(--sp-hair);background-image:linear-gradient(#54585D 1px,transparent 1px),linear-gradient(90deg,#54585D 1px,transparent 1px);background-size:16px 16px;opacity:1}

.sp-row{display:flex;align-items:center;gap:8px;padding:12px;font:400 14px/1.429 var(--blazon-font-mono);white-space:nowrap}

.sp-ico{display:inline-block;width:var(--size);height:var(--size);background:var(--blazon-text);-webkit-mask:var(--ico) center/100% 100% no-repeat;mask:var(--ico) center/100% 100% no-repeat}

.sp-key-demo{display:inline-flex;align-items:center;gap:8px;padding:8px 16px;background:var(--blazon-accent);color:var(--blazon-accent-text);border:var(--sp-edge-signal);border-radius:2px;box-shadow:var(--sp-plate);font:400 12px/1.333 var(--blazon-font-mono);letter-spacing:0.08em;text-transform:uppercase}

.sp-key-demo .sp-ico{background:var(--blazon-accent-text)}

</style>
<div class="sp-icons"><div class="sp-cell"><div class="sp-big"><div class="sp-frame"><span class="sp-ico" style="--ico:url(brand-assets/icons/arrow-right.svg);--size:96px"></span></div></div><div class="sp-row"><span class="sp-ico" style="--ico:url(brand-assets/icons/arrow-right.svg);--size:24px"></span><code>arrow-right</code></div></div><div class="sp-cell"><div class="sp-big"><div class="sp-frame"><span class="sp-ico" style="--ico:url(brand-assets/icons/check.svg);--size:96px"></span></div></div><div class="sp-row"><span class="sp-ico" style="--ico:url(brand-assets/icons/check.svg);--size:24px"></span><code>check</code></div></div><div class="sp-cell"><div class="sp-big"><div class="sp-frame"><span class="sp-ico" style="--ico:url(brand-assets/icons/download.svg);--size:96px"></span></div></div><div class="sp-row"><span class="sp-ico" style="--ico:url(brand-assets/icons/download.svg);--size:24px"></span><code>download</code></div></div><div class="sp-cell"><div class="sp-big"><div class="sp-frame"><span class="sp-ico" style="--ico:url(brand-assets/icons/file.svg);--size:96px"></span></div></div><div class="sp-row"><span class="sp-ico" style="--ico:url(brand-assets/icons/file.svg);--size:24px"></span><code>file</code></div></div><div class="sp-cell"><div class="sp-big"><div class="sp-frame"><span class="sp-ico" style="--ico:url(brand-assets/icons/token.svg);--size:96px"></span></div></div><div class="sp-row"><span class="sp-ico" style="--ico:url(brand-assets/icons/token.svg);--size:24px"></span><code>token</code></div></div><div class="sp-cell"><div class="sp-big"><div class="sp-frame"><span class="sp-ico" style="--ico:url(brand-assets/icons/warning.svg);--size:96px"></span></div></div><div class="sp-row"><span class="sp-ico" style="--ico:url(brand-assets/icons/warning.svg);--size:24px"></span><code>warning</code></div></div></div>

## On a key

The one orange part in a view is the thing that acts. Here the download icon sits on the primary key and takes the label color, `text.onSignal`.

<div style="margin:16px 0"><span class="sp-key-demo"><span class="sp-ico" style="--ico:url(brand-assets/icons/download.svg);--size:24px"></span>Download</span></div>
