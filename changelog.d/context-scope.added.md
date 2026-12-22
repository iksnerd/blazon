A page (front matter) and an asset (sidecar) can say which contexts they belong to, with
`context: surface=mobile` or a list. The brand book's context picker hides what belongs
elsewhere and prefers a logo scoped to the chosen context, `brand.json` carries `context`,
and an unknown modifier or context is `context-scope-invalid`.
