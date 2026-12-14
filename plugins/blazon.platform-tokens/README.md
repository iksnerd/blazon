# blazon.platform-tokens

The plugin blazon ships to write a brand's color, dimension, typography, gradient and motion tokens as native files for apps: Android resources, an iOS Swift file with an asset catalog, and Jetpack Compose Kotlin. It fills the `build` role and needs only Node: no browser. It reads `brand.json` through the plugin protocol and nothing else, so a new output format needed no change in blazon's core.

## Install and first run

Install blazon in the project, not globally: `npm install --save-dev @iksnerd/blazon`. Run it as `npx blazon <command>`. Without a local install, `npx blazon` fetches an unrelated package of that name.

1. Add the plugin to `plugins` in `blazon.json` (the snippet below). The brand needs color, dimension, typography, gradient or motion tokens, or nothing is written.
2. Run `npx blazon doctor`. It checks Node, that `blazon.json` loads, and the folder blazon runs its plugins from. It does not look for Chrome, because this plugin draws in no browser.
3. Run `npx blazon build` (or `npx blazon tokens`). The files are written to `<tokensOutDir>/blazon.platform-tokens/` (`dist/tokens/blazon.platform-tokens/` by default), under `android/`, `ios/` and `compose/`, with a `README.txt` that says where to copy each one.

```json
{
  "plugins": [ { "name": "blazon.platform-tokens" } ]
}
```

The manual's [plugins chapter](../../docs/manual/14-shipped-plugins.md#blazonplatform-tokens) says how to use each file and what each finding means.

## What goes where

| File | Holds |
|---|---|
| `android/values/colors.xml` | `<color name="color_brand_primary">`, `#RRGGBB` or `#AARRGGBB` |
| `android/values-night/colors.xml` | The colors the dark context changes |
| `android/values/dimens.xml` | `<dimen>` in dp: a px is 1 dp, a rem is 16 |
| `ios/BlazonTokens.swift` (`ios/<Prefix>Tokens.swift` with a `prefix`) | `public enum BlazonColors` (SwiftUI `Color`) and `BlazonDimensions` (`CGFloat`); a color the dark context changes follows the system appearance |
| `ios/Colors.xcassets` | A colorset for each color, with a dark appearance where the dark context changes it |
| `android/values/typography.xml` | Only with typography tokens. `<string>` family names, `<integer>` weights and a `<style>` for each text style. See "Typography" |
| `compose/Typography.kt` | Only with typography tokens. `BlazonFontNames`, `BlazonFonts`, `BlazonFontWeights` and `BlazonTypography` (`TextStyle`) |
| `android/drawable/<name>.xml` | Only with gradient tokens. A `<shape>` with a linear `<gradient>`, one file for each token. See "Gradients and motion" |
| `android/values/motion.xml` | Only with duration tokens. `<integer>` in milliseconds |
| `android/interpolator/<name>.xml` | Only with cubicBezier tokens. A `<pathInterpolator>`, one file for each token |
| `compose/Gradients.kt`, `compose/Motion.kt` | Only with those tokens. `BlazonGradients` (`Brush`), and `BlazonMotion` (`Int` milliseconds and `CubicBezierEasing`) |
| `compose/Colors.kt`, `compose/Dimens.kt` | `BlazonColors`, `BlazonDarkColors` (every color, dark where the dark context sets one, so the whole object can be swapped) and `BlazonDimens` (`Dp`) |

`color` and `dimension` tokens are written, and from a `border` token its width, as a dimension named `<token path>.width` (`border.rule` is `border.rule.width`: `border_rule_width` on Android, `borderRuleWidth` in Swift and Kotlin). The border's colour is not written (it is a colour token or a hex in the composite) and its style is not carried: a style other than `solid` gets one `border-style-dropped` info finding for the token. A width that is not in px or rem is a `dimension-unreadable` warning and the token is left out. `include` and `exclude` match the border token's own path (`border.rule`), not `.width`. Typography, fontFamily and fontWeight tokens are written as described under "Typography". Any other type is named once in a `tokens-skipped` finding. Gradient, duration and cubicBezier tokens are written as described under "Gradients and motion". That leaves out shadow, transition and number tokens. A token's value is its resolved value, so an alias is written with the value it points at and keeps its own name. Colors are converted to sRGB with colorjs.io, with alpha kept.

## Checked with the platform tools

The Swift file type-checks with `swiftc -typecheck` for macOS 10.15 and iOS 13, and the asset catalog compiles with `actool`. Kotlin is not compiled; it is written against the Compose `Color(Long)` and `Dp` API.

## Options

| Option | Default | Does |
|---|---|---|
| `platforms` | `["android", "ios", "compose"]` | Any of those three |
| `context` | none (the default tokens) | A context as `modifier=name`, such as `surface=app`, as `blazon get --context` takes it. Its values are the main files. See "A named context" |
| `dark` | the context named `dark` | The name of the context that is the dark appearance |
| `prefix` | none | Letters and digits, starting with a letter. See "What the prefix reaches" |
| `include` | none (every token) | A list of token path prefixes in dot form; only the tokens under one of them are written |
| `exclude` | none | A list of token path prefixes in dot form; the tokens under one of them are not written. Applied after `include` |

`include` and `exclude` take path prefixes, not patterns: no glob, no regular expression. An entry matches a token when its names, split at the dots, are the first names of the token's path, compared as plain text one by one. `["breakpoint", "component.button.website"]` matches `breakpoint.md` and every token under `component.button.website`, and does not match `breakpoints.x`. Each name is letters, digits, `_` and `-`, and a list holds 1 to 100 entries (an empty list is refused, it would write nothing); anything else is an `option-invalid` finding and the option is ignored. They apply to colors, dimensions and the dark context, in every output. An entry that matches no token of the brand is not an error: a `filter-unmatched` info finding names it, so a typo shows. A token left out by `include` or `exclude` is not counted in `tokens-skipped`.

```json
{
  "plugins": [
    { "name": "blazon.platform-tokens", "options": { "prefix": "Acme", "exclude": ["radius"] } }
  ]
}
```

Run on blazon's own example brand with this entry, `blazon tokens` writes the same files as with no options except for the iOS names below, and no `radius.*` dimension in any output.

## A named context

A brand with a `surface` modifier (contexts `web`, the default, and `app`) can give `layout.nav` 96px in `web` and 123px in `app`. With no `context` option the files hold the default's values, so `dimens.xml` says 96dp. For an app, name the app's context:

```json
{
  "plugins": [
    { "name": "blazon.platform-tokens", "options": { "context": "surface=app", "platforms": ["android", "compose"] } }
  ]
}
```

The context's values become the main files: `values/colors.xml`, `values/dimens.xml`, `BlazonColors`, `BlazonDimens` and the Swift file and catalog. A token the context leaves out is not written. The context is put over the default's tokens by the same code every other reader of a context uses, so `surface=web` (the default context) gives the same files as no option. The dark context still overlays colors as before, from the one named `dark` or the `dark` option, now against the named context's values: a color the dark context does not change falls back to the named context's value at night.

The build stops with a reason and writes nothing (exit 2) when the string is not `modifier=name`, when the brand has no such context (the reason lists the pairs it has, as `blazon get --context` does), or when the context is of the same modifier as the dark context (`theme=light` with a `theme` dark context): the dark values are a delta over the default, not over another context of their own modifier. Set `dark` to a context of another modifier, or give `context` one of another modifier. `include` and `exclude` apply to the named context's tokens.

## Typography

`typography`, `fontFamily` and `fontWeight` tokens are written for every platform asked for. `include`, `exclude`, `prefix` and `context` apply to them as to any token, and typography is written once, with the main values (the dark context changes colors only). A `fontFamily` token is named in the files as a family; a text style that uses a family no kept `fontFamily` token has (an inline family, or the token is excluded) gets one named `<style path>.fontFamily`. A family is known by the first name in its stack that is not a CSS generic family; a stack of generic names only (`monospace`) is written with that name and maps to the platform's own face.

**A font is a name, not a file.** The token names a family; blazon writes the name as a string and does not write, convert or find a font file. The app bundles the fonts and tells the code which they are: on Compose set `BlazonFonts.<name>` to a `FontFamily` at startup (until then it is `FontFamily.SansSerif`, `Serif`, `Monospace`, `Cursive` or `Default`, from the generic name in the stack), on iOS bundle and register the font so `Font.custom` finds it, and on Android set `android:fontFamily="@font/..."` in your own theme: the styles do not set it, because a resource name is a file in your `res/font/`.

| Part | Android (`typography.xml`) | Compose (`Typography.kt`) | Swift (`BlazonTypography`) |
|---|---|---|---|
| `fontSize` | `android:textSize` in `sp` | `.sp` | points, `size` |
| `lineHeight` | `android:lineHeight` in `sp`, API 28 | `.sp` | `lineHeight` in points, or `nil` |
| `fontWeight` | `android:textFontWeight`, API 28 | `FontWeight.W100` to `W900` | `Font.Weight` |
| `letterSpacing` | `android:letterSpacing` in em | `.em`, or `.sp` for px | `kerning` in points |
| `fontFamily` | `<string>` name only | `BlazonFontNames` and `BlazonFonts` | `BlazonFontNames`, and `Font.custom` or `Font.system` |

- **sp, not dp.** A text size is `sp` on Android and Compose, so it follows the user's font size setting. Layout dimensions stay `dp`. A px size is 1 sp and a rem is 16 sp. Android writes `<style>` items, not `<dimen>`: a style holds the whole text style in one place, and a `<dimen>` in sp has no weight or spacing to go with it.
- **Line height.** In DTCG it is a unitless multiplier of the size. It is converted with the size: 0.917 on a 96 px size is 88.032 sp. A line height given as a size in px or rem is taken as it is. A token with no line height leaves the platform's default.
- **Letter spacing.** An em stays an em where the platform has it (Android, Compose), so it follows the size. Swift has points only, so it is the em times the size (-0.01 em at 96 is -0.96). A px is points on Swift, sp on Compose and, on Android, divided by the size to make an em. A rem is 16 px. A bare 0 is 0; any other number without a unit is not read.
- **Weight.** A number from 1 to 1000 is rounded to the nearest hundred (a half goes up) and held to 100 to 900, so 450 is 500 and 1000 is 900. A DTCG name (`bold`, `semi-bold`, `extra-black` and the rest, any case) gives its number. Compose and Swift use one name per hundred, and Android gets the number:

| Token | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 |
|---|---|---|---|---|---|---|---|---|---|
| Compose | `W100` | `W200` | `W300` | `W400` | `W500` | `W600` | `W700` | `W800` | `W900` |
| Swift | `.ultraLight` | `.thin` | `.light` | `.regular` | `.medium` | `.semibold` | `.bold` | `.heavy` | `.black` |

- **Swift limits.** A SwiftUI `Font` holds no line height or letter spacing, so a style is a `BlazonTextStyle` (the font, `size`, `kerning`, `lineHeight`) and `Text.blazonTextStyle(_:)` applies the font and the kerning. SwiftUI has no exact line height: the app sets `.lineSpacing` from `lineHeight` itself. The sizes are fixed points and Dynamic Type is not set up (an app can scale `size` with `@ScaledMetric`). `Font.weight` on a custom font works when the family has that weight or is a variable font.
- **Names.** As in "Names": the whole path, so `type.h1` is `type_h1` on Android and `typeH1` in Swift and Kotlin, `font.family.display` is `font_family_display` and `fontFamilyDisplay`, and the weight `font.weight.bold` is `font_weight_bold` and `fontWeightBold`. Android styles, strings and integers are separate resource types, so they never collide with each other.
- **What cannot be converted.** A typography token with no `fontSize` or one that is not px or rem (including an alias that did not resolve), a `fontWeight`, `letterSpacing` or `lineHeight` that cannot be read, a value that is not an object of parts, a `fontFamily` or `fontWeight` token that cannot be read: each is a `typography-unreadable` warning naming the token and the part, and the token is left out. A part that is absent is left to the platform's default.

Kotlin is written against the Compose `TextStyle`, `FontFamily`, `FontWeight` and `sp`/`em` API and is not compiled here. The Swift file is type-checked for macOS 10.15 on a machine with `swiftc` by a test; the Android XML is not built.

## Gradients and motion

`gradient`, `duration` and `cubicBezier` tokens are written for every platform asked for. `include`, `exclude`, `prefix` and `context` apply to them as to any token, and they are written once, with the main values (the dark context changes colors only, so a gradient it changes is ignored). Names follow "Names": the whole path, so `gradient.hero` is `gradient_hero` on Android and `gradientHero` in Swift and Kotlin.

| Token | Android | Compose | Swift |
|---|---|---|---|
| `gradient` | `res/drawable/<name>.xml`, a `<shape>` with a linear `<gradient android:angle="0">` and an `<item android:offset android:color>` for each stop | `BlazonGradients.<name>`, a `Brush.horizontalGradient(colorStops = ...)` | `BlazonGradients.<name>`, a `LinearGradient` of `Gradient.Stop`s from `.leading` to `.trailing` |
| `duration` | `<integer>` in `values/motion.xml`, milliseconds | `BlazonMotion.<name>`, an `Int` of milliseconds | `BlazonDurations.<name>`, a `TimeInterval` in seconds |
| `cubicBezier` | `res/interpolator/<name>.xml`, a `<pathInterpolator>` with `controlX1` to `controlY2` | `BlazonMotion.<name>`, a `CubicBezierEasing(x1, y1, x2, y2)` | `BlazonEasings.<name>`, a `BlazonEasing` whose `animation(duration:)` is `Animation.timingCurve` |

- **Direction.** A DTCG gradient has stops and no angle, so the direction is the plugin's choice: left to right on every platform (Android `angle="0"`, a horizontal Compose brush, `.leading` to `.trailing`, which flips in a right-to-left layout). The `angle` that blazon's own CSS uses (180 degrees, to the bottom, unless the token sets one) is not read: Android's linear gradient has angles only in steps of 45 degrees, and the other two want points, not degrees. Rotate or re-aim the result in the app when a design asks for another direction.
- **Stops.** A color is read like any color token, with alpha, and an alias is already replaced by its value. A position is held to 0 to 1 and never goes back before the stop before it, as CSS treats it, and a color outside sRGB is clamped with a `color-out-of-gamut` warning. Stops as `<item>` in an Android `<gradient>` need API 24.
- **Duration.** `ms` and `s` are read (`{ "value": 0.3, "unit": "s" }` or `"0.3s"`) and written in milliseconds, rounded to a whole number on Android and Compose, and in seconds in Swift. Another unit, a calculation or a negative value is a `motion-unreadable` warning.
- **Easing.** The value must be four numbers, with x1 and x2 within 0 and 1 (the CSS rule). A keyword such as `ease-in-out`, a CSS `cubic-bezier()` string or any other shape is a `motion-unreadable` warning. y values outside 0 and 1 (an overshoot) are kept. Swift has no `UnitCurve` before iOS 17, so the curve is a small struct that makes an `Animation` from the control points, which iOS 13 and macOS 10.15 have. Compose passes the object straight to `tween(durationMillis = BlazonMotion.<duration>, easing = BlazonMotion.<curve>)`: there is no helper for it, because it is one call.
- **What cannot be converted.** A gradient with fewer than two stops, a stop that is not an object, has a color or a position that cannot be read, or a value that is not an array: each is a `gradient-unreadable` warning naming the token and the stop, and the token is left out.
- **One namespace on Android.** Durations and font weights are both `<integer>`, so they are named together and one never repeats the name of the other. A gradient, an easing curve and a duration are different resource types from colors and dimensions.

Kotlin is written against `Brush.horizontalGradient`, `CubicBezierEasing` and `Color(Long)` and is not compiled here. The Swift file is type-checked for macOS 10.15 and, where the iOS simulator SDK is installed, for iOS 13, by a test. The Android XML is not built, and the API 24 limit for stops is from the Android documentation.

## What the prefix reaches

Checked by running the plugin on the example brand with and without `"prefix": "Acme"` and comparing the two file trees and the names in them.

| Output | Reached | With `Acme` |
|---|---|---|
| `android/values/colors.xml`, `values-night/colors.xml`, `dimens.xml` | Yes, first in each resource name | `acme_social_format_square_height` |
| `ios/` Swift file name | Yes | `AcmeTokens.swift` (`BlazonTokens.swift` with no prefix) |
| `ios/Colors.xcassets` colorset names | Yes, the prefix in lowerCamel in front of the Swift name | `acmeSignalOrange.colorset` |
| `android/drawable`, `android/interpolator` file names | Yes, first in each name | `acme_gradient_hero.xml` |
| Swift types | Yes | `AcmeColors`, `AcmeDimensions`, `AcmeTypography`, `AcmeTextStyle`, `AcmeFontNames`, `AcmeFontWeights`, `AcmeGradients`, `AcmeDurations`, `AcmeEasing`, `AcmeEasings` |
| Kotlin objects | Yes | `AcmeColors`, `AcmeDarkColors`, `AcmeDimens`, `AcmeTypography`, `AcmeFonts`, `AcmeFontNames`, `AcmeFontWeights`, `AcmeGradients`, `AcmeMotion` |
| Names of the members of the Swift and Kotlin types | No, the type already says it | `AcmeColors.signalOrange` |
| Kotlin `package` line | No | `package blazon.tokens` |
| `README.txt` | Only the Swift file name it mentions | `add AcmeTokens.swift and Colors.xcassets ...` |

The Kotlin package stays `blazon.tokens` with any prefix. The Kotlin files are meant to be copied into your module and the package line set to yours (the file says so in `README.txt`), so the plugin does not guess a package name, and a second option for it is not worth the surface. With no prefix every file is byte-identical to what earlier versions wrote.

## Names

One token has a name for each output, from its dotted path. Android keeps every segment; the others drop a leading `color` segment of a color token, because the type or the catalog says it is a color. Take the color `color.brand.primary` and the dimension `space.4` with the prefix `Acme`:

| Output | Color | Dimension | Rule |
|---|---|---|---|
| Android resource | `acme_color_brand_primary` | `acme_space_4` | prefix, then every segment, lower snake case |
| Swift member | `brandPrimary` | `space4` | lowerCamel, leading `color` dropped |
| Kotlin member | `brandPrimary` | `space4` | as Swift |
| Asset catalog colorset | `acmeBrandPrimary` | none | prefix in lowerCamel, then the Swift name |

So one color is `acme_color_brand_primary` on Android and `brandPrimary` elsewhere; that is deliberate and the names are not changed. Without the prefix the Android name has no `acme_`, and the colorset is `brandPrimary`. The longer rules (digits, keywords, collisions) are in the manual.

## Not written

Shadow, transition and number tokens are not written, and nor is the colour or style of a `border` token (its width is); the build names the skipped types in one `tokens-skipped` finding.

## Development (a blazon source checkout only)

This section is for people changing blazon. An installed package has no `src/` folder, so none of it applies there.

The source is `src/shipped/platform-tokens/`, and `npm run build:plugins` bundles it, with the blazon code it uses, into `bin/blazon-blazon.platform-tokens.🔌`, the one file that holds the plugin's code and that `plugins/shipped.lock` pins. It loads nothing from `node_modules`, so the pin covers all the code it runs, apart from Node itself.
