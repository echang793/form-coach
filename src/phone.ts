/** Checks that the app's main parts work on this phone. Only the web app has them; see `phone.web.ts`. */
export type Finding = { id: string; label: string; ok: boolean | null; say: string; detail: string };
export const canTest = false;
export const startVoice = (_: string): void => {};
export async function runChecks(_: (f: Finding) => void): Promise<void> {}
export async function about(): Promise<string[]> { return []; }
export async function sendWords(_: string): Promise<'sent' | 'copied' | 'closed'> { return 'closed'; }
