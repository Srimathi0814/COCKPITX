/**
 * Configurable BLE GATT definitions for COCKPITX ESP32 integration.
 *
 * The dashboard receiver firmware shares the telemetry service and notify UUIDs.
 */
export const BLEConfig = {
  // Expected ESP32 advertising name prefixes for prioritization during scanning
  DEVICE_NAME_PREFIXES: ['ESP32', 'COCKPITX', 'VISTEON'],

  SERVICE_UUID: '0000A000-0000-1000-8000-00805F9B34FB',
  CHARACTERISTICS: {
    TELEMETRY_NOTIFY: '0000A001-0000-1000-8000-00805F9B34FB',
    FUEL_LEVEL_READ: '0000A002-0000-1000-8000-00805F9B34FB',  // Optional individual read
    BATTERY_READ: '0000A003-0000-1000-8000-00805F9B34FB',     // Optional individual read
    SECURITY_EVENT: '0000A004-0000-1000-8000-00805F9B34FB',   // Accident / Fuel theft event notify
    COMMAND_WRITE: '0000A005-0000-1000-8000-00805F9B34FB',    // App -> ESP32 commands
  },

  SCAN_TIMEOUT_MS: 12000,
  CONNECTION_TIMEOUT_MS: 10000,
  RECONNECT_DELAY_MS: 3000,
  MAX_RECONNECT_ATTEMPTS: 3,
  STALE_DATA_THRESHOLD_MS: 15000,
};

export const DataSourceStatus = {
  SIMULATION: 'SIMULATION',
  LIVE_BLE: 'LIVE_BLE',
  CONNECTING: 'CONNECTING',
  DISCONNECTED: 'DISCONNECTED',
  RECONNECTING: 'RECONNECTING',
  DATA_UNAVAILABLE: 'DATA_UNAVAILABLE',
};

export default BLEConfig;
