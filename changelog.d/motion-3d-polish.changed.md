`blazon.motion-3d` gives clearer refusals: a misspelt `preset` beside a
`finish` now reports the preset, `quality` on a flat preset says how to get a 3D
look, and a bad `quality` in a settings file is prefixed with `settings: `. A 3D
look with a finish other than `brand` no longer reports `logo-contrast`, because
it ignores the SVG's fill. The README, manual and skill now give the 3D defaults
(1280 x 720, 120 frames, `background` as the stage backdrop), the time limits,
and say that `keepLogoColor` only changes `prism`.
