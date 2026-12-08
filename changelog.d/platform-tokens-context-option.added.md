`blazon.platform-tokens` takes a `context` option, `modifier=name` as `blazon get --context` does
(for example `surface=app`), and writes that context's values as the Android, iOS and Compose
files, so an app gets its own `layout.nav` and not the default's. The dark context still overlays
colors. An unknown context stops the build with the pairs the brand has, and writes nothing. With
no option the files are unchanged.
