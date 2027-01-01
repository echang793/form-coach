/** Photo guesses need the browser's vision library, so the native build leaves them out. */
export type Guess = { id: string; score: number };
export const canPhoto = false;
export async function pickPhoto(): Promise<Blob | null> { return null; }
export async function guessFood(_: Blob): Promise<Guess[]> { return []; }
