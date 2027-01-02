import { Platform } from 'react-native';

/** Which phone's words to use in instructions. Anything that isn't Android gets the iPhone ones. */
export const android = Platform.OS === 'android' || (Platform.OS === 'web' && typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent));
/** True when it was opened from the Home Screen instead of a browser tab. */
export const installed = () => Platform.OS === 'web' && typeof window !== 'undefined' && ((navigator as { standalone?: boolean }).standalone === true || !!window.matchMedia?.('(display-mode: standalone)').matches);
