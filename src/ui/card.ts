/** What goes on a picture she can share. Never her name, weight, food or photos. */
export type CardSpec = { title: string; stats: { big: string; small: string }[]; heading?: string; lines: string[]; figure: string };
/** Only the web app can draw the picture. */
export const canCard = false;
export async function drawCard(_: CardSpec, _look: { skin: string; figure: string }): Promise<File | null> { return null; }
