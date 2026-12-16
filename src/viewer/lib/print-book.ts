import { createContext, useContext } from 'react';

/**
 * True under the print book. A printed page has no hover, so a color there keeps its value in view, and a stateful screen
 * control such as a tooltip must not mount in it (the book would not settle).
 */
export const PrintBookContext = createContext(false);

export const usePrintBook = (): boolean => useContext(PrintBookContext);
