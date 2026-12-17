import { createContext, useContext } from 'react';
import { DEFAULT_VIEWER_OPTIONS } from '../../core/config/defaults.js';
import type { ViewerOptions } from '../../types/index.js';

/** The `viewer` options of blazon.json. The app provides them; the print book sits outside the provider and keeps the defaults. */
export const ViewerOptionsContext = createContext<ViewerOptions>(DEFAULT_VIEWER_OPTIONS);

export const useViewerOptions = (): ViewerOptions => useContext(ViewerOptionsContext);
