# acme.go-notes

A reference plugin for blazon, written in Go with the [grovyx plugin SDK](https://github.com/iksnerd/grovyx-spec/tree/main/go/sdk): a `check` that reports each token whose description is missing or blank. It is a warning, `acme.go-notes/empty-description`, so `blazon check` passes and `blazon check --strict` fails.

It was written for the grovyx plugin protocol (RFC 0002 of grovyx-spec), not for blazon. That it runs here unchanged shows that a program written for one host runs in another: the SDK only needs to be told the host's name, `Host: "blazon"`, which sets the manifest flag to `--blazon-manifest`.

It exits `2` with a reason, and not `0`, when it cannot judge: a request that is not for the `check` role, or a brand that is not a version 2 blazon brand. The SDK refuses a request of another version.

## Build and use it

You need Go 1.25 or later and read access to the SDK's repository, which is private for now: without it `go build` cannot download the module, and the test for this plugin skips. The built program is not kept in the repository; build it into your project:

```bash
mkdir -p plugins/acme.go-notes
(cd examples/plugins/acme.go-notes && go build -o ../../../plugins/acme.go-notes/blazon-acme.go-notes .)

# Check that it follows the protocol
blazon plugin check plugins/acme.go-notes/blazon-acme.go-notes

# Pin it, so blazon will run it: a check plugin must be pinned
blazon plugin pin plugins/acme.go-notes --name acme.go-notes
```

Then allow it in `blazon.json`:

```json
{
  "plugins": [ { "name": "acme.go-notes" } ]
}
```

A compiled program needs no interpreter, so the pin's interpreter rules do not apply to it. Build it again after any change and pin it again: the pin covers the bytes.
