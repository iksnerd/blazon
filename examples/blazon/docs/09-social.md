---
title: Social media
order: 9
group: Applications
cover: accent
section: social
description: The mark on Graphite, headlines in Big Shoulders, one orange accent.
---

## Profile image

The Bone mark (`blazon-bone`) on a Graphite square. The mark is not placed on Signal Orange.

## Posts

Headlines in Big Shoulders Display (`type.h1` or `type.h2`) on Bone or Graphite. Body text in IBM Plex Sans (`type.body`). Signal Orange is used once per image, for the thing the post is about.

## Do not

- Add shadows or blur: the only shadow is the hard `shadow.plate`.
- Round the corners of an image or a card.

## Specimens

Two cards and the profile image, drawn from the `aurora` background, the Bone logo and the type tokens. The sizes follow the `social.format` tokens: 1200 by 630 for a link preview and 1080 by 1080 for a square post. Type scales with the card.

<style>
:root{--sp-rule:2px solid var(--blazon-border);--sp-hair:1px solid #54585D;--sp-edge-signal:2px solid #1E1F21;--sp-plate:4px 4px 0 0 #1E1F21;--sp-shim:2px 2px 0 0 #1E1F21;--sp-recess:inset 2px 2px 0 0 #1E1F21}

.dark{--sp-plate:4px 4px 0 0 #101113;--sp-shim:2px 2px 0 0 #101113;--sp-recess:inset 2px 2px 0 0 #8C9096}

.sp-cards{display:flex;flex-wrap:wrap;gap:32px;align-items:flex-start;margin:16px 0}

.sp-card{position:relative;container-type:inline-size;background:#1E1F21 url(brand-assets/backgrounds/aurora.svg) center/cover;color:#F2F0EB;overflow:hidden;border:var(--sp-rule)}

.sp-card img{position:absolute;height:6cqw}

.sp-card h3{position:absolute;margin:0;font:800 64px/1.0 var(--blazon-font-display);font-size:7cqw;line-height:1;color:#F2F0EB}

.sp-card p{position:absolute;margin:0;font:400 16px/1.5 var(--blazon-font-body);font-size:2.2cqw;color:#F2F0EB}

.sp-cards figure{max-width:100%}

.sp-wide{width:min(480px,100%);aspect-ratio:1200/630}

.sp-wide img{left:6cqw;top:6cqw}

.sp-wide h3{left:6cqw;bottom:14cqw;max-width:60cqw}

.sp-wide p{left:6cqw;bottom:6cqw}

.sp-square{width:min(300px,100%);aspect-ratio:1}

.sp-square img{left:6cqw;top:6cqw}

.sp-square h3{left:6cqw;right:6cqw;bottom:6cqw;font-size:9cqw}

.sp-profile{width:min(160px,100%);aspect-ratio:1;display:flex;align-items:center;justify-content:center;background:#1E1F21;border:var(--sp-rule)}

.sp-profile img{width:70%}

.sp-cards figcaption{margin-top:8px;font:400 12px/1.333 var(--blazon-font-mono);letter-spacing:0.08em;color:var(--blazon-muted);text-transform:uppercase}

</style>
<div class="sp-cards"><figure style="margin:0"><div class="sp-card sp-wide"><img src="brand-assets/logos/blazon-bone.svg" alt="blazon"><h3>Say it in one line.</h3><p>A brand book that checks itself.</p></div><figcaption>Link preview, horizontal</figcaption></figure><figure style="margin:0"><div class="sp-card sp-square"><img src="brand-assets/logos/blazon-bone.svg" alt="blazon"><h3>One signal. Every surface.</h3></div><figcaption>Square post</figcaption></figure><figure style="margin:0"><div class="sp-profile"><img src="brand-assets/logos/blazon-bone.svg" alt="blazon"></div><figcaption>Profile image</figcaption></figure></div>

The glow of the background is its one orange accent, so a card adds none of its own.

<!-- blazon:assets backgrounds -->
