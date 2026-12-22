// Text made safe to put in XML or HTML. There is one function for each set of characters, because what a plugin writes is bytes a test
// or a golden file may compare: a wider set is not a harmless change.

/** `&`, `<` and `>`: the text between two tags */
export const escapeText = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** `&`, `<`, `>` and `"`: text, or a value in double quotes */
export const escapeAttribute = (text: string): string => escapeText(text).replace(/"/g, '&quot;');

/** `&`, `<`, `>`, `"` and `'` as numeric references: text, or a value in either quotes */
export const escapeNumeric = (text: string): string => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
