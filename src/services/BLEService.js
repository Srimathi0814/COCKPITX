import { PermissionsAndroid, Platform } from 'react-native';
import { BLEConfig, DataSourceStatus } from '../constants/BLEConfig';
import { decodeDashboardTelemetry } from '../utils/dashboardTelemetry';

let BleManagerClass = null;
try {
  // Dynamically require so Expo Go or environments lacking native BLE don't crash on import
  const bleModule = require('react-native-ble-plx');
  BleManagerClass = bleModule?.BleManager || null;
} catch (_e) {
  BleManagerClass = null;
}

const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';

export function decodeBase64ToUtf8(base64) {
  if (!base64 || typeof base64 !== 'string') return '';
  try {
    const clean = base64.replace(/[^A-Za-z0-9+/=]/g, '');
    const bytes = [];
    let i = 0;
    while (i < clean.length) {
      const enc1 = BASE64_CHARS.indexOf(clean.charAt(i++));
      const enc2 = BASE64_CHARS.indexOf(clean.charAt(i++));
      const enc3 = BASE64_CHARS.indexOf(clean.charAt(i++));
      const enc4 = BASE64_CHARS.indexOf(clean.charAt(i++));
      if (enc1 < 0 || enc2 < 0) break;
      const chr1 = (enc1 << 2) | (enc2 >> 4);
      bytes.push(chr1);
      if (enc3 !== 64 && enc3 >= 0) {
        const chr2 = ((enc2 & 15) << 4) | (enc3 >> 2);
        bytes.push(chr2);
      }
      if (enc4 !== 64 && enc4 >= 0) {
        const chr3 = ((enc3 & 3) << 6) | enc4;
        bytes.push(chr3);
      }
    }
    if (typeof TextDecoder !== 'undefined') {
      return new TextDecoder('utf-8').decode(new Uint8Array(bytes));
    }
    return String.fromCharCode(...bytes);
  } catch (_err) {
    return '';
  }
}

export function encodeUtf8ToBase64(str) {
  if (!str) return '';
  const bytes = [];
  for (let i = 0; i < str.length; i++) {
    bytes.push(str.charCodeAt(i) & 0xff);
  }
  let output = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b1 = bytes[i];
    const b2 = i + 1 < bytes.length ? bytes[i + 1] : NaN;
    const b3 = i + 2 < bytes.length ? bytes[i + 2] : NaN;
    const enc1 = b1 >> 2;
    const enc2 = ((b1 & 3) << 4) | (Number.isNaN(b2) ? 0 : b2 >> 4);
    const enc3 = Number.isNaN(b2) ? 64 : ((b2 & 15) << 2) | (Number.isNaN(b3) ? 0 : b3 >> 6);
    const enc4 = Number.isNaN(b3) ? 64 : b3 & 63;
    output +=
      BASE64_CHARS.charAt(enc1) +
      BASE64_CHARS.charAt(enc2) +
      BASE64_CHARS.charAt(enc3) +
      BASE64_CHARS.charAt(enc4);
  }
  return output;
}

/**
 * Validates and normalizes JSON telemetry from ESP32.
 * Rejects invalid formats or out-of-range numbers without inventing data.
 */
export function parseSensorPayload(rawString) {
  if (!rawString || typeof rawString !== 'string') {
    return { valid: false, error: 'Empty BLE payload' };
  }

  const frame = rawString.trim();
  const isDashboardFrame = frame.startsWith('@');
  let parsed;
  try {
    parsed = isDashboardFrame ? decodeDashboardTelemetry(frame) : JSON.parse(frame);
  } catch (_e) {
    return { valid: false, error: 'Malformed JSON telemetry from ESP32' };
  }

  if (isDashboardFrame && !parsed) {
    return { valid: false, error: 'Invalid dashboard telemetry frame' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { valid: false, error: 'Telemetry payload must be a JSON object' };
  }

  const supportedFields = {
    fuelLevel: false,
    batteryVoltage: false,
    speed: false,
    temperature: false,
    batteryCurrent: false,
    accidentDetected: false,
    fuelTheftAlert: false,
  };

  let fuelLevel = null;
  if (parsed.fuelLevel !== undefined && parsed.fuelLevel !== null) {
    const val = Number(parsed.fuelLevel);
    if (Number.isFinite(val) && val >= 0 && val <= 100) {
      fuelLevel = Number(val.toFixed(1));
      supportedFields.fuelLevel = true;
    }
  }

  let batteryVoltage = null;
  if (parsed.batteryVoltage !== undefined && parsed.batteryVoltage !== null) {
    const val = Number(parsed.batteryVoltage);
    if (Number.isFinite(val) && val >= 0 && val <= (isDashboardFrame ? 600 : 32)) {
      batteryVoltage = Number(val.toFixed(2));
      supportedFields.batteryVoltage = true;
    }
  }

  let speed = null;
  if (parsed.speed !== undefined && parsed.speed !== null) {
    const val = Number(parsed.speed);
    if (Number.isFinite(val) && val >= 0 && val <= 400) {
      speed = Math.round(val);
      supportedFields.speed = true;
    }
  }

  let temperature = null;
  if (parsed.temperature !== undefined && parsed.temperature !== null) {
    const val = Number(parsed.temperature);
    if (Number.isFinite(val) && val >= -40 && val <= 180) {
      temperature = Number(val.toFixed(1));
      supportedFields.temperature = true;
    }
  }

  let batteryCurrent = null;
  if (parsed.batteryCurrent !== undefined && parsed.batteryCurrent !== null) {
    const val = Number(parsed.batteryCurrent);
    if (Number.isFinite(val) && val >= -200 && val <= 200) {
      batteryCurrent = Number(val.toFixed(2));
      supportedFields.batteryCurrent = true;
    }
  }

  const accidentDetected = Boolean(parsed.accidentDetected);
  if (parsed.accidentDetected !== undefined) {
    supportedFields.accidentDetected = true;
  }

  const fuelTheftAlert = Boolean(parsed.fuelTheftAlert);
  if (parsed.fuelTheftAlert !== undefined) {
    supportedFields.fuelTheftAlert = true;
  }

  const hasAnySensor =
    supportedFields.fuelLevel ||
    supportedFields.batteryVoltage ||
    supportedFields.speed ||
    supportedFields.temperature ||
    supportedFields.accidentDetected ||
    supportedFields.fuelTheftAlert;

  if (!hasAnySensor) {
    return { valid: false, error: 'Payload contained no recognized valid sensor fields' };
  }

  const parsedTs = parsed.timestamp ? new Date(parsed.timestamp) : new Date();
  const timestamp = Number.isNaN(parsedTs.getTime()) ? new Date().toISOString() : parsedTs.toISOString();

  return {
    valid: true,
    data: {
      fuelLevel,
      batteryVoltage,
      ...(isDashboardFrame && {
        batteryPack: true,
        evMode: parsed.evMode,
        ignitionOn: parsed.ignitionOn,
      }),
      speed,
      temperature,
      batteryCurrent,
      accidentDetected,
      fuelTheftAlert,
      timestamp,
      supportedFields,
      source: DataSourceStatus.LIVE_BLE,
      isSimulated: false,
    },
  };
}

class BLEServiceImpl {
  constructor() {
    this.manager = null;
    this.isNativeAvailable = false;
    this.connectedDevice = null;
    this.subscriptions = [];
    this.scanTimer = null;
    this.reconnectTimer = null;
    this.manualDisconnect = false;
    this.reconnectAttempts = 0;
    this.listeners = new Set();

    this._initManager();
  }

  _initManager() {
    if (!BleManagerClass || Platform.OS === 'web') {
      this.isNativeAvailable = false;
      return;
    }
    try {
      this.manager = new BleManagerClass();
      this.isNativeAvailable = true;
    } catch (_err) {
      this.manager = null;
      this.isNativeAvailable = false;
    }
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  _emit(event) {
    this.listeners.forEach((cb) => {
      try {
        cb(event);
      } catch (err) {
        console.warn('[BLEService] Listener error:', err?.message);
      }
    });
  }

  getAvailabilityInfo() {
    if (!this.isNativeAvailable) {
      return {
        available: false,
        reason:
          Platform.OS === 'web'
            ? 'Bluetooth Low Energy is not supported in Web preview. Use an Android Expo Development Build.'
            : 'Native BLE module is unavailable in Expo Go. Build an Expo Development Build (eas build --profile development) to use ESP32 BLE.',
      };
    }
    return { available: true, reason: null };
  }

  async requestPermissions() {
    if (Platform.OS !== 'android') {
      return { granted: true };
    }

    try {
      const apiLevel = typeof Platform.Version === 'number' ? Platform.Version : parseInt(Platform.Version, 10);
      if (apiLevel >= 31) {
        const result = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        ]);

        const scanOk = result[PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN] === PermissionsAndroid.RESULTS.GRANTED;
        const connectOk =
          result[PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT] === PermissionsAndroid.RESULTS.GRANTED;

        if (!scanOk || !connectOk) {
          return {
            granted: false,
            error: 'Bluetooth Scan & Connect permissions were denied. Please enable Nearby Devices permission in Android Settings.',
          };
        }
        return { granted: true };
      }

      const locResult = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
      if (locResult !== PermissionsAndroid.RESULTS.GRANTED) {
        return {
          granted: false,
          error: 'Location permission is required on Android for BLE device scanning.',
        };
      }
      return { granted: true };
    } catch (error) {
      return {
        granted: false,
        error: error?.message || 'Failed requesting Bluetooth permissions.',
      };
    }
  }

  async checkBluetoothState() {
    if (!this.isNativeAvailable || !this.manager) {
      return { enabled: false, state: 'Unavailable', error: this.getAvailabilityInfo().reason };
    }

    try {
      const state = await this.manager.state();
      if (state === 'PoweredOn') {
        return { enabled: true, state };
      }
      const messageMap = {
        PoweredOff: 'Bluetooth is turned off. Please enable Bluetooth to scan for your ESP32.',
        Unauthorized: 'Bluetooth permission is unauthorized. Check app permissions.',
        Unsupported: 'This device does not support Bluetooth Low Energy.',
        Resetting: 'Bluetooth adapter is resetting. Try again in a moment.',
        Unknown: 'Bluetooth adapter state is unknown.',
      };
      return {
        enabled: false,
        state,
        error: messageMap[state] || `Bluetooth state: ${state}`,
      };
    } catch (error) {
      return {
        enabled: false,
        state: 'Error',
        error: error?.message || 'Unable to read Bluetooth adapter state.',
      };
    }
  }

  isTargetESP32Device(device) {
    const name = (device?.name || device?.localName || '').toUpperCase();
    return BLEConfig.DEVICE_NAME_PREFIXES.some((prefix) => name.includes(prefix));
  }

  async startScan(onDeviceFound, onScanStatus) {
    const availability = this.getAvailabilityInfo();
    if (!availability.available) {
      onScanStatus?.({ scanning: false, error: availability.reason });
      return { ok: false, error: availability.reason };
    }

    const perm = await this.requestPermissions();
    if (!perm.granted) {
      onScanStatus?.({ scanning: false, error: perm.error });
      return { ok: false, error: perm.error };
    }

    const adapter = await this.checkBluetoothState();
    if (!adapter.enabled) {
      onScanStatus?.({ scanning: false, error: adapter.error });
      return { ok: false, error: adapter.error };
    }

    this.stopScan();
    const seen = new Map();
    onScanStatus?.({ scanning: true, error: null });

    try {
      this.manager.startDeviceScan(null, { allowDuplicates: false }, (error, device) => {
        if (error) {
          this.stopScan();
          onScanStatus?.({ scanning: false, error: error.message || 'BLE scan error' });
          return;
        }
        if (!device) return;
        const displayName = device.name || device.localName;
        if (!displayName) return;

        const isESP32 = this.isTargetESP32Device(device);
        const normalized = {
          id: device.id,
          name: displayName,
          rssi: typeof device.rssi === 'number' ? device.rssi : -85,
          isESP32,
          isConnectable: device.isConnectable !== false,
        };

        seen.set(device.id, normalized);
        const sorted = Array.from(seen.values()).sort((a, b) => {
          if (a.isESP32 !== b.isESP32) return a.isESP32 ? -1 : 1;
          return b.rssi - a.rssi;
        });
        onDeviceFound?.(sorted);
      });

      this.scanTimer = setTimeout(() => {
        this.stopScan();
        onScanStatus?.({ scanning: false, error: null, timedOut: true });
      }, BLEConfig.SCAN_TIMEOUT_MS);

      return { ok: true };
    } catch (error) {
      this.stopScan();
      const msg = error?.message || 'Failed to start BLE scan';
      onScanStatus?.({ scanning: false, error: msg });
      return { ok: false, error: msg };
    }
  }

  stopScan() {
    if (this.scanTimer) {
      clearTimeout(this.scanTimer);
      this.scanTimer = null;
    }
    try {
      this.manager?.stopDeviceScan();
    } catch (_e) {
      // ignore stopScan when idle
    }
  }

  async connect(deviceId) {
    const availability = this.getAvailabilityInfo();
    if (!availability.available) {
      return { ok: false, error: availability.reason };
    }

    const perm = await this.requestPermissions();
    if (!perm.granted) {
      return { ok: false, error: perm.error };
    }

    this.stopScan();
    this.manualDisconnect = false;
    this._clearSubscriptions();
    this._emit({ type: 'STATUS', status: DataSourceStatus.CONNECTING, deviceId });

    try {
      const device = await this.manager.connectToDevice(deviceId, {
        timeout: BLEConfig.CONNECTION_TIMEOUT_MS,
      });

      await device.discoverAllServicesAndCharacteristics();
      this.connectedDevice = device;
      this.reconnectAttempts = 0;

      // Monitor unexpected disconnection
      const disconnectSub = device.onDisconnected((error) => {
        this._clearSubscriptions();
        this.connectedDevice = null;

        if (this.manualDisconnect) {
          this._emit({
            type: 'DISCONNECTED',
            expected: true,
            deviceId,
            reason: 'Disconnected by user',
          });
          return;
        }

        this._emit({
          type: 'DISCONNECTED',
          expected: false,
          deviceId,
          reason: error?.message || 'Unexpected BLE link loss',
        });
        this._attemptReconnect(deviceId);
      });
      this.subscriptions.push(disconnectSub);

      await this._subscribeToVehicleCharacteristics(device);

      this._emit({
        type: 'CONNECTED',
        device: {
          id: device.id,
          name: device.name || device.localName || 'ESP32_COCKPITX',
        },
      });

      return {
        ok: true,
        device: {
          id: device.id,
          name: device.name || device.localName || 'ESP32_COCKPITX',
        },
      };
    } catch (error) {
      this.connectedDevice = null;
      const message = error?.message || 'Unable to connect to ESP32 device.';
      this._emit({ type: 'ERROR', error: message });
      return { ok: false, error: message };
    }
  }

  async _subscribeToVehicleCharacteristics(device) {
    try {
      const services = await device.services();
      const targetService = services.find(
        (s) => s.uuid.toUpperCase() === BLEConfig.SERVICE_UUID.toUpperCase()
      );

      if (!targetService) {
        this._emit({
          type: 'GATT_WARNING',
          message: `Connected, but COCKPITX service (${BLEConfig.SERVICE_UUID}) was not found on device. Awaiting matching ESP32 firmware UUIDs.`,
        });
        return;
      }

      const characteristics = await targetService.characteristics();
      const telemetryChar = characteristics.find(
        (c) => c.uuid.toUpperCase() === BLEConfig.CHARACTERISTICS.TELEMETRY_NOTIFY.toUpperCase()
      );

      if (telemetryChar) {
        if (telemetryChar.isReadable) {
          try {
            const initial = await telemetryChar.read();
            this._handleCharacteristicValue(initial?.value);
          } catch (_readErr) {
            // Optional initial read
          }
        }
        if (telemetryChar.isNotifiable || telemetryChar.isIndicatable) {
          const sub = telemetryChar.monitor((err, characteristic) => {
            if (err) {
              this._emit({ type: 'ERROR', error: err.message || 'Telemetry notification error' });
              return;
            }
            this._handleCharacteristicValue(characteristic?.value);
          });
          this.subscriptions.push(sub);
        }
      }

      const securityChar = characteristics.find(
        (c) => c.uuid.toUpperCase() === BLEConfig.CHARACTERISTICS.SECURITY_EVENT.toUpperCase()
      );
      if (securityChar && (securityChar.isNotifiable || securityChar.isIndicatable)) {
        const secSub = securityChar.monitor((err, characteristic) => {
          if (err) return;
          this._handleCharacteristicValue(characteristic?.value);
        });
        this.subscriptions.push(secSub);
      }
    } catch (error) {
      this._emit({
        type: 'GATT_WARNING',
        message: error?.message || 'GATT service discovery encountered an issue.',
      });
    }
  }

  _handleCharacteristicValue(base64Value) {
    if (!base64Value) return;
    const rawText = decodeBase64ToUtf8(base64Value);
    const result = parseSensorPayload(rawText);
    if (!result.valid) {
      this._emit({ type: 'PAYLOAD_ERROR', error: result.error, rawText });
      return;
    }
    this._emit({ type: 'TELEMETRY', payload: result.data });
  }

  _attemptReconnect(deviceId) {
    if (this.manualDisconnect || this.reconnectAttempts >= BLEConfig.MAX_RECONNECT_ATTEMPTS) {
      this._emit({
        type: 'STATUS',
        status: DataSourceStatus.DISCONNECTED,
        reason: 'Reconnection attempts exhausted.',
      });
      return;
    }

    this.reconnectAttempts += 1;
    this._emit({
      type: 'STATUS',
      status: DataSourceStatus.RECONNECTING,
      attempt: this.reconnectAttempts,
      maxAttempts: BLEConfig.MAX_RECONNECT_ATTEMPTS,
    });

    this.reconnectTimer = setTimeout(async () => {
      if (this.manualDisconnect) return;
      const res = await this.connect(deviceId);
      if (!res.ok && !this.manualDisconnect) {
        this._attemptReconnect(deviceId);
      }
    }, BLEConfig.RECONNECT_DELAY_MS);
  }

  async sendCommand(commandObj) {
    if (!this.connectedDevice) {
      return { ok: false, error: 'No ESP32 device connected.' };
    }
    try {
      const payload = typeof commandObj === 'string' ? commandObj : JSON.stringify(commandObj);
      const encoded = encodeUtf8ToBase64(payload);
      await this.connectedDevice.writeCharacteristicWithResponseForService(
        BLEConfig.SERVICE_UUID,
        BLEConfig.CHARACTERISTICS.COMMAND_WRITE,
        encoded
      );
      return { ok: true };
    } catch (error) {
      return { ok: false, error: error?.message || 'Failed writing BLE command.' };
    }
  }

  _clearSubscriptions() {
    this.subscriptions.forEach((sub) => {
      try {
        sub?.remove?.();
      } catch (_e) {
        // ignore
      }
    });
    this.subscriptions = [];
  }

  async disconnect() {
    this.manualDisconnect = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this._clearSubscriptions();

    if (this.connectedDevice) {
      const id = this.connectedDevice.id;
      try {
        await this.connectedDevice.cancelConnection();
      } catch (_e) {
        // ignore
      }
      this.connectedDevice = null;
      this._emit({ type: 'DISCONNECTED', expected: true, deviceId: id });
    }
    return { ok: true };
  }
}

export const BLEService = new BLEServiceImpl();
export default BLEService;
