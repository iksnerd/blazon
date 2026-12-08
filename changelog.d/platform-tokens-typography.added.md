`blazon.platform-tokens` writes typography. A `typography`, `fontFamily` or `fontWeight` token
becomes an Android `<style>` in `typography.xml` (sizes and line heights in `sp`), a Compose
`BlazonTypography` of `TextStyle`s, and a SwiftUI `BlazonTypography` of text styles in the Swift file.
A font is written as a name for the app to bind to the files it bundles. A weight is rounded to the
nearest of 100 to 900, a line height multiplier is turned into a size, and a style that cannot be
converted is a `typography-unreadable` warning. A brand with no typography token gets the same files
as before.
