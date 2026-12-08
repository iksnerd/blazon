`blazon.platform-tokens` writes gradient, duration and cubicBezier tokens. A gradient
is an Android drawable, a Compose `Brush` and a SwiftUI `LinearGradient`, left to right,
because a DTCG gradient has stops and no angle. A duration is `<integer>` milliseconds,
`Int` milliseconds and a `TimeInterval`. An easing curve is a `pathInterpolator`, a
`CubicBezierEasing` and a SwiftUI `timingCurve`. A value that cannot be read is a
`gradient-unreadable` or `motion-unreadable` warning. A brand with none of these tokens
gets the same files as before.
