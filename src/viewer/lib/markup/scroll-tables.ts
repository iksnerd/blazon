/**
 * Each table in rendered Markdown sits in a box that scrolls sideways, so a table wider than the screen never widens the
 * page. The box is a tab stop: a keyboard user can only scroll it when it can take focus.
 */
export function scrollTables(html: string): string {
  return html.replace(/<table[\s>][\s\S]*?<\/table>/gi, (table) => `<div class="blazon-table-scroll overflow-x-auto" tabindex="0">${table}</div>`);
}
