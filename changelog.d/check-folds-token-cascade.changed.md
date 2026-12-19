`blazon check`, `tokens` and `build` print a failed resolver or token source
first and fold the errors that only say a token is missing into one count line,
so a deleted token file no longer buries its own error among dozens. `--json`
still lists every finding.
