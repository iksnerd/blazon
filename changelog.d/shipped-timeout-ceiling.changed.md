A plugin that ships with blazon may now declare a `timeout_ms` of up to 600
seconds, and the call lasts what its manifest declares. The host no longer
knows any plugin by name. `blazon.motion-3d` keeps its 360 seconds, now for the
check role too. Every other plugin, and a project pin that shadows a shipped
name, stays capped at 60 seconds.
