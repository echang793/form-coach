import { tr } from './i18n';
import { Alert, Platform } from 'react-native';
/** A short message. React Native's Alert does nothing in a browser, so the page's own box is used there. */
export const notify = (t: string, b?: string) => { const title = tr(t); const body = b && tr(b); if (Platform.OS === 'web') window.alert(body ? `${title}\n\n${body}` : title); else Alert.alert(title, body); };
