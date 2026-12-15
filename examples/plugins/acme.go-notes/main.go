// Command blazon-acme.go-notes is a reference blazon plugin written with the grovyx plugin SDK for Go: a `check` that
// reports each token whose description is missing or blank. The same program speaks the grovyx plugin protocol
// (RFC 0002 of grovyx-spec), so it runs in any host that fills a `check` role.
//
//	blazon-acme.go-notes --blazon-manifest   prints the manifest
//	blazon-acme.go-notes                     reads one request on standard input and prints its answer
package main

import (
	"log"
	"strings"

	"github.com/iksnerd/grovyx-spec/go/sdk"
)

const pluginName = "acme.go-notes"

type request struct {
	Type  string `json:"type"`
	Brand struct {
		Format  string `json:"format"`
		Version int    `json:"version"`
		Tokens  []struct {
			Path        string `json:"path"`
			Description string `json:"description"`
		} `json:"tokens"`
	} `json:"brand"`
}

type finding struct {
	Code     string `json:"code"`
	Severity string `json:"severity"`
	Path     string `json:"path"`
	Message  string `json:"message"`
}

func handle(r sdk.Request) sdk.Response {
	var in request
	if err := r.Decode(&in); err != nil {
		return sdk.Refuse("the request is not one this plugin reads: %v", err)
	}
	if in.Type != "check" {
		return sdk.Refuse("this plugin fills the check role")
	}
	if in.Brand.Format != "blazon-brand" {
		return sdk.Refuse("the brand in the request is not a blazon brand: its format is %q, not \"blazon-brand\"", in.Brand.Format)
	}
	if in.Brand.Version != 2 {
		return sdk.Refuse("the brand in the request is version %d; this reader understands version 2", in.Brand.Version)
	}

	findings := []finding{}
	for _, token := range in.Brand.Tokens {
		if strings.TrimSpace(token.Description) == "" {
			findings = append(findings, finding{
				Code:     pluginName + "/empty-description",
				Severity: "warning",
				Path:     token.Path,
				Message:  token.Path + " has no description",
			})
		}
	}
	return sdk.Answer(map[string]any{"findings": findings})
}

func main() {
	plugin, err := sdk.New(sdk.Plugin{
		// Blazon starts a plugin with --blazon-manifest, and the SDK answers the flag named for the host.
		Host:     "blazon",
		Manifest: sdk.Manifest{Roles: []string{"check"}, Title: "Go notes", TimeoutMS: 10000},
		Handle:   handle,
	})
	if err != nil {
		log.Fatal(err)
	}
	plugin.Main()
}
