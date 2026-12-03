`blazon check` warns with `logo-variant-missing` when the background of the default theme or of a context is dark (or light) and the brand has not configured the
logo variant the book draws on it, naming the variant the book falls back to. `logo: { deny }` on the background token silences it.
