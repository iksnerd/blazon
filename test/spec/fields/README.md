# Marked request fields

The cases for a request field that a host's profile marks as able to hold a secret (RFC 0002 sections 3.5 and 9). They have the same kinds and keys as `core/check` and `core/admit` (see `core/README.md`), and every case here has a non-empty `marked_fields` or labels a request field.

```
fields/check/         the check command, with a manifest that lists `secret_fields`
fields/admit/start/   admission of a plugin that receives a marked field
fields/admit/refuse/  refusals: a labelled field that is not marked or not listed, an unpinned plugin that receives one
```

A host whose profile marks a request field must pass every file here as well as `core/`. A host whose profile marks none does not claim this folder, and its report does not list these files. The folder has its own tag, `rfc-0002-fields-v1`, set when two independent hosts that mark a field pass it (RFC 0002 section 14, step 5).
