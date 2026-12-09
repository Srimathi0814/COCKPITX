import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

let Notifications = null;
try {
  Notifications = require('expo-notifications');
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
} catch (_e) {
  Notifications = null;
}

class NotificationServiceImpl {
  async requestPermissions() {
    if (!Notifications || Platform.OS === 'web') {
      return { granted: false, reason: 'Local notifications unavailable on web.' };
    }
    try {
      const existing = await Notifications.getPermissionsAsync();
      if (existing.status === 'granted') return { granted: true };
      const req = await Notifications.requestPermissionsAsync();
      return { granted: req.status === 'granted' };
    } catch (error) {
      return { granted: false, reason: error?.message || 'Permission request failed' };
    }
  }

  async dispatchAlertFeedback(alert, settings) {
    if (!alert) return;

    if (settings?.soundAlerts) {
      try {
        if (alert.severity === 'critical') {
          await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        } else if (alert.severity === 'warning') {
          await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        } else {
          await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
      } catch (_e) {
        // Ignore haptics on unsupported devices
      }
    }

    if (settings?.notificationsEnabled && Notifications && Platform.OS !== 'web') {
      try {
        const perm = await Notifications.getPermissionsAsync();
        if (perm.status === 'granted') {
          await Notifications.scheduleNotificationAsync({
            content: {
              title: `COCKPITX • ${alert.title}`,
              body: alert.description,
              sound: Boolean(settings?.soundAlerts),
              data: { alertId: alert.id, category: alert.category },
            },
            trigger: null,
          });
        }
      } catch (_e) {
        // Graceful fallback when running in restricted client
      }
    }
  }
}

export const NotificationService = new NotificationServiceImpl();
export default NotificationService;
