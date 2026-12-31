/** Address of the optional online coach server. Set EXPO_PUBLIC_COACH_URL in .env and rebuild. Only https is accepted. */
const url = process.env.EXPO_PUBLIC_COACH_URL ?? '';
export const COACH_URL = url.startsWith('https://') ? url : '';
