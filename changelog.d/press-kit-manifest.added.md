`blazon.press-kit` writes `press-kit.json`, a manifest of every file in the kit
(kind, role, type, size, SHA-256, image size and alt), in the kit and the zip,
with a JSON Schema and a `<name>.manifest.json` beside the zip that adds the
zip's own hash. The new `include` option bundles the brand book PDF
(`blazon.print-book`) and the social cards (`blazon.social-cards`) into
`books/` and `social/`, and the `press` asset category is copied to `press/`.
