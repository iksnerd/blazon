# Acme reference fixture

An invented brand project for the viewer tests: no third party's text, logos or names are in it. It has the kinds of pages, tokens and assets the
viewer draws (locales, gradients, proportions, sidecar assets, image-led sections) so the tests run in every checkout.
A test copies it with `acmeProject()` (`test/support/acme-reference.ts`) and never builds in this folder.
