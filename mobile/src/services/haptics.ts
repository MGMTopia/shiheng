import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

let lastTap = 0;

/**
 * A light confirm tap after logging. On Android it goes through the view's haptic
 * feedback, which follows the system touch-feedback setting and needs no VIBRATE
 * permission (that permission stays blocked in app.json).
 */
export function confirmTap(): void {
  const now = Date.now();
  if (now - lastTap < 400) return;
  lastTap = now;
  if (Platform.OS === 'android') {
    Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm).catch(() => undefined);
  } else if (Platform.OS === 'ios') {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  }
}
