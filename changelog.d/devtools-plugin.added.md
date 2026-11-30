A new shipped plugin, `blazon.devtools`, writes the files a developer tool's
brand needs from its tokens and logo: terminal themes for Ghostty, iTerm2,
Windows Terminal and VS Code, a color palette as JSON, TypeScript and Go, a
README banner for light and dark mode, and README badges. The terminal colors
are the tokens the brand names in `ansi`; blazon does not guess them, and
warns when a slot or a badge is under its contrast bar. It needs Node only.
