/** Text inside a tag or an attribute value: every character that could end it or start markup becomes a numeric reference. */
export const escapeHtml = (text: string): string => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
