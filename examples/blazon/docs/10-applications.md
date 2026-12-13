---
title: Applications
order: 10
group: Applications
cover: canvas
section: applications
description: "Where the identity is used: the viewer, the printed book, the README."
---

## The brand book and its viewer

Both are built by blazon from the tokens in this folder: colors, type and the square, ruled shapes come from `tokens/`, not from hand-set styles.

## Printed book

The print book uses the same tokens at paper size: Graphite text on Bone, 2px rules, no shadows.

## README and the terminal

The README header uses the Graphite mark on Bone. Terminal output stays plain text; Signal Orange is not used where color is unavailable.

## Specimens

Three applications drawn from the colors, type tokens and logo files of this folder. Each frame has a 2px rule and square corners. The viewer bar is Graphite, and the README and the page are Bone, in either theme of the book.

<style>
.sp-apps{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:32px;margin:16px 0}

.sp-app{margin:0;min-width:0}

.sp-app:last-child{grid-column:1/-1}

.sp-app>figcaption{margin-top:8px;font:400 12px/1.333 var(--blazon-font-mono);letter-spacing:0.08em;color:var(--blazon-muted);text-transform:uppercase}

.sp-bone{background:var(--blazon-surface-light);color:var(--blazon-surface-dark);border:2px solid var(--blazon-surface-dark);outline:2px solid var(--blazon-border);min-height:260px;box-sizing:border-box}

.sp-bar{display:flex;align-items:center;gap:16px;padding:12px 16px;background:var(--blazon-surface-dark);color:var(--blazon-surface-light);border-bottom:2px solid var(--blazon-surface-dark);font:400 12px/1.333 var(--blazon-font-mono);letter-spacing:0.08em;text-transform:uppercase}

.sp-bar img{height:24px}

.sp-body{padding:16px;display:flex;flex-direction:column;gap:12px;align-items:flex-start}

.sp-body h4{margin:0;font:800 40px/1.1 var(--blazon-font-display)}

.sp-body p{margin:0;font:400 14px/1.429 var(--blazon-font-body);color:#54585D}

.sp-code{margin:0;padding:12px 16px;background:#D9D6CF;border:2px solid var(--blazon-surface-dark);font:400 14px/1.429 var(--blazon-font-mono);align-self:stretch;overflow-x:auto;color:var(--blazon-surface-dark)}

.sp-key{font:400 12px/1.333 var(--blazon-font-mono);letter-spacing:0.08em;text-transform:uppercase;padding:8px 16px;background:#FF5A1F;color:var(--blazon-surface-dark);border:2px solid var(--blazon-surface-dark);border-radius:2px;box-shadow:4px 4px 0 0 var(--blazon-surface-dark)}

.sp-readme{padding:16px}

.sp-readme img{height:32px;display:block;margin-bottom:16px}

.sp-page{padding:16px}

.sp-page h4{margin:0 0 8px;font:800 40px/1.1 var(--blazon-font-display);border-bottom:2px solid var(--blazon-surface-dark);padding-bottom:8px}

.sp-page table{width:100%;border-collapse:collapse;font:400 14px/1.429 var(--blazon-font-body);background:transparent}

.sp-page td,.sp-page th{border:0;border-bottom:1px solid #54585D;padding:4px 8px}

.sp-page td,.sp-page th{text-align:left;color:var(--blazon-surface-dark)}

</style>
<div class="sp-apps">

<figure class="sp-app">

<div class="sp-bone">

<div class="sp-bar"><img src="brand-assets/logos/blazon-bone.svg" alt="blazon">Brand book</div>

<div class="sp-body">

<h4>Built to spec</h4>

<p>One build writes the CSS, the typed module and the book.</p>

<div class="sp-code">blazon build ./brand</div>

<div class="sp-key">Open the book</div>

</div>

</div>

<figcaption>The viewer</figcaption>

</figure>

<figure class="sp-app">

<div class="sp-bone sp-readme">

<div><img src="brand-assets/logos/blazon-graphite.svg" alt="blazon"></div>

<p style="margin:0 0 12px;font:400 16px/1.5 var(--blazon-font-body)">A compiler for brand books.</p>

<div class="sp-code">npm install @iksnerd/blazon</div>

</div>

<figcaption>README header</figcaption>

</figure>

<figure class="sp-app">

<div class="sp-bone sp-page">

<h4>Color</h4>

<table>

<tr><th>Role</th><th>Light</th></tr>

<tr><td>text.primary</td><td>Graphite</td></tr>

<tr><td>surface.background</td><td>Bone</td></tr>

<tr><td>rule.default</td><td>Graphite</td></tr>

</table>

</div>

<figcaption>Printed book, one page</figcaption>

</figure>

</div>

Terminal output stays plain text:

```text
$ blazon build ./brand
[blazon] Compiling brand book & design tokens...
  Wrote dist/site/brand.json
  Built static brand book site
  Emitted dist/tokens/theme.css
  Emitted dist/tokens/tokens.ts
```
