`blazon check` now runs its rules in every combination declared in
`combinations`, not only in each context alone, and tags what it finds with the
combination (`theme=dark,product=mobile`). A brand that declares one may get new
errors, which also stop `blazon build` and `blazon tokens`.
