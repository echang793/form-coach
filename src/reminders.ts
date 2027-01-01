import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { tr } from './i18n';
import { State } from './coach/state';

export const canRemind = Platform.OS !== 'web';
/** Our days count from Monday as 0. iOS counts from Sunday as 1. */
export const iosWeekday = (day: number) => ((day + 1) % 7) + 1;

/** Replaces every scheduled reminder. These are made on the phone, so nothing is sent through a server. */
export async function syncReminders(r: State['reminders']): Promise<'ok' | 'denied'> {
  if (!canRemind) return 'ok';
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!r || !r.days.length) return 'ok';
  const { granted } = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
  if (!granted) return 'denied';
  for (const day of r.days) {
    await Notifications.scheduleNotificationAsync({
      content: { title: tr('Time to train'), body: tr('Your next workout is ready.') },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: iosWeekday(day), hour: r.hour, minute: r.minute },
    });
  }
  return 'ok';
}
