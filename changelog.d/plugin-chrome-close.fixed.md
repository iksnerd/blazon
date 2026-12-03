The plugins that draw with Chrome (brand-deck, favicons, logo-geometry, logo-kit, press-kit, print-book and social-cards) no longer
wait for Chrome's own shutdown, which can take 30 s on a loaded computer and eat the host's 60 s limit for a call. They wait 8 s, then
end Chrome's process group, and they do so when the plugin fails too.
