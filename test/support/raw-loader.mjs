// Node's side of Vite's `?raw`: a specifier ending in `?raw` loads as the text of that file. tsx resolves the rest, so this goes in beside it with `--import`.
import { register } from 'node:module';

register('./raw-hooks.mjs', import.meta.url);
