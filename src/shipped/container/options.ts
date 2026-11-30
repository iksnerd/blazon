import { findingFor, isObject, type Finding } from '../shared/plugin.js';
import { NAME } from './request.js';

export type { Finding };
export const finding = findingFor(NAME);
const invalid = (message: string): Finding => finding('option-invalid', 'error', 'options', message);

/**
 * The findings for the options as given: none for absent options or `{}`, an `option-invalid` error for each key otherwise, because the
 * plugin takes no options. Nothing here throws, and a wrong option does not stop the files being written.
 */
export function optionFindings(raw: unknown): Finding[] {
  if (raw === undefined) return [];
  if (!isObject(raw)) return [invalid(`options must be an object, and ${NAME} takes no options`)];
  return Object.keys(raw)
    .sort()
    .map((key) => invalid(`unknown option "${key}": ${NAME} takes no options`));
}
