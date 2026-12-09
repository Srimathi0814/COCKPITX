import AsyncStorage from '@react-native-async-storage/async-storage';
import { DefaultSettings } from '../constants/Thresholds';

const KEYS = {
  SETTINGS: '@cockpitx/settings_v1',
  PAIRED_DEVICE: '@cockpitx/paired_device_v1',
  ALERTS: '@cockpitx/alerts_v1',
  TELEMETRY_HISTORY: '@cockpitx/telemetry_history_v1',
  JOURNEYS: '@cockpitx/journeys_v1',
  OFFLINE_JOURNEY_MODE: '@cockpitx/offline_journey_mode_v1',
};

const MAX_ALERTS = 100;
const MAX_HISTORY_POINTS = 48;
const MAX_JOURNEYS = 20;

async function safeGetJSON(key, fallback) {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch (error) {
    console.warn(`[StorageService] Failed reading ${key}:`, error?.message || error);
    return fallback;
  }
}

async function safeSetJSON(key, value) {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
    return { ok: true };
  } catch (error) {
    console.warn(`[StorageService] Failed writing ${key}:`, error?.message || error);
    return { ok: false, error: error?.message || 'Storage write failed' };
  }
}

export const StorageService = {
  async loadSettings() {
    const saved = await safeGetJSON(KEYS.SETTINGS, null);
    if (!saved || typeof saved !== 'object') {
      return { ...DefaultSettings };
    }
    return {
      ...DefaultSettings,
      ...saved,
      vehicleProfile: {
        ...DefaultSettings.vehicleProfile,
        ...(saved.vehicleProfile || {}),
      },
      thresholds: {
        ...DefaultSettings.thresholds,
        ...(saved.thresholds || {}),
      },
      emergencyContacts: Array.isArray(saved.emergencyContacts)
        ? saved.emergencyContacts
        : DefaultSettings.emergencyContacts,
    };
  },

  async saveSettings(settings) {
    return safeSetJSON(KEYS.SETTINGS, settings);
  },

  async loadPairedDevice() {
    return safeGetJSON(KEYS.PAIRED_DEVICE, null);
  },

  async savePairedDevice(device) {
    if (!device) {
      try {
        await AsyncStorage.removeItem(KEYS.PAIRED_DEVICE);
        return { ok: true };
      } catch (error) {
        return { ok: false, error: error?.message || 'Failed clearing paired device' };
      }
    }
    return safeSetJSON(KEYS.PAIRED_DEVICE, device);
  },

  async loadAlerts() {
    const list = await safeGetJSON(KEYS.ALERTS, []);
    return Array.isArray(list) ? list : [];
  },

  async saveAlerts(alerts) {
    const trimmed = Array.isArray(alerts) ? alerts.slice(0, MAX_ALERTS) : [];
    return safeSetJSON(KEYS.ALERTS, trimmed);
  },

  async loadTelemetryHistory() {
    const history = await safeGetJSON(KEYS.TELEMETRY_HISTORY, { fuel: [], voltage: [] });
    return {
      fuel: Array.isArray(history?.fuel) ? history.fuel : [],
      voltage: Array.isArray(history?.voltage) ? history.voltage : [],
    };
  },

  async saveTelemetryHistory(history) {
    const payload = {
      fuel: (history?.fuel || []).slice(-MAX_HISTORY_POINTS),
      voltage: (history?.voltage || []).slice(-MAX_HISTORY_POINTS),
    };
    return safeSetJSON(KEYS.TELEMETRY_HISTORY, payload);
  },

  async loadJourneys() {
    const list = await safeGetJSON(KEYS.JOURNEYS, []);
    return Array.isArray(list) ? list : [];
  },

  async saveJourneys(journeys) {
    const trimmed = Array.isArray(journeys) ? journeys.slice(0, MAX_JOURNEYS) : [];
    return safeSetJSON(KEYS.JOURNEYS, trimmed);
  },

  async loadOfflineJourneyMode() {
    const value = await safeGetJSON(KEYS.OFFLINE_JOURNEY_MODE, false);
    return Boolean(value);
  },

  async saveOfflineJourneyMode(enabled) {
    return safeSetJSON(KEYS.OFFLINE_JOURNEY_MODE, Boolean(enabled));
  },

  async clearAllData() {
    try {
      await AsyncStorage.multiRemove(Object.values(KEYS));
      return { ok: true };
    } catch (error) {
      return { ok: false, error: error?.message || 'Failed clearing storage' };
    }
  },
};

export default StorageService;
