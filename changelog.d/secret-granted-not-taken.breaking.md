A plugin whose config entry grants it a `BLAZON_SECRET_` variable in `env`
is refused unless its manifest lists that variable in `secret_env`, even
when the manifest does not list it in `env` at all. Before, such a grant was
ignored and the plugin started (RFC 0002 section 3.5).
