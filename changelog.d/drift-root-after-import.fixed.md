`blazon drift` reads a `:root` or `html` rule that follows a statement such as
`@import` as a root rule, so a later `.dark` value no longer wins and reports
false drift.
