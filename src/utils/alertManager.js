export const AlertCategories = {
  ALL: 'ALL',
  FUEL_THEFT: 'FUEL_THEFT',
  ACCIDENT: 'ACCIDENT',
  BATTERY: 'BATTERY',
  FUEL: 'FUEL',
  BLE: 'BLE',
  JOURNEY: 'JOURNEY',
  EMERGENCY: 'EMERGENCY',
};

export const AlertSeverities = {
  CRITICAL: 'critical',
  WARNING: 'warning',
  INFO: 'info',
};

export function createAlertRecord({
  category,
  title,
  description,
  severity = AlertSeverities.INFO,
  location = 'Location unavailable',
  coordinates = null,
  conditionKey = null,
  sensorSnapshot = null,
  isSimulated = false,
  isDemoFeature = false,
}) {
  return {
    id: `alert-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    category,
    title,
    description,
    severity,
    location,
    coordinates,
    conditionKey,
    sensorSnapshot,
    isSimulated,
    isDemoFeature,
    resolved: false,
    read: false,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Prevents duplicate unresolved alerts for the exact same unchanged condition
 * (or recent identical condition within deduplication window).
 */
export function shouldCreateAlert(existingAlerts = [], conditionKey, cooldownMs = 60000) {
  if (!conditionKey) return true;

  const now = Date.now();
  const duplicate = existingAlerts.find((item) => {
    if (item.conditionKey !== conditionKey) return false;
    if (!item.resolved) return true;
    const ageMs = now - new Date(item.timestamp).getTime();
    return ageMs < cooldownMs;
  });

  return !duplicate;
}

/**
 * Evaluates current validated telemetry against user thresholds to determine
 * whether a new condition alert should be generated.
 */
export function evaluateTelemetryConditions({
  telemetry,
  thresholds,
  existingAlerts = [],
  locationLabel = 'Current Location',
  coordinates = null,
}) {
  if (!telemetry) return [];

  const generated = [];
  const isSim = Boolean(telemetry.isSimulated);
  const fuel = telemetry.fuelLevel;
  const voltage = telemetry.batteryVoltage;

  const snapshot = {
    fuelLevel: Number.isFinite(fuel) ? fuel : null,
    batteryVoltage: Number.isFinite(voltage) ? voltage : null,
    ...(telemetry.batteryPack && { batteryPack: true }),
    speed: Number.isFinite(telemetry.speed) ? telemetry.speed : null,
    temperature: Number.isFinite(telemetry.temperature) ? telemetry.temperature : null,
    source: telemetry.source || 'UNKNOWN',
  };

  if (Number.isFinite(fuel) && thresholds) {
    if (fuel <= thresholds.criticalFuelPercent) {
      if (shouldCreateAlert(existingAlerts, 'CRITICAL_FUEL')) {
        generated.push(
          createAlertRecord({
            category: AlertCategories.FUEL,
            title: 'Critical Fuel Level',
            description: `Fuel dropped to ${fuel.toFixed(0)}% (below ${thresholds.criticalFuelPercent}% critical threshold). Refuel immediately.`,
            severity: AlertSeverities.CRITICAL,
            location: locationLabel,
            coordinates,
            conditionKey: 'CRITICAL_FUEL',
            sensorSnapshot: snapshot,
            isSimulated: isSim,
          })
        );
      }
    } else if (fuel <= thresholds.lowFuelPercent) {
      if (shouldCreateAlert(existingAlerts, 'LOW_FUEL')) {
        generated.push(
          createAlertRecord({
            category: AlertCategories.FUEL,
            title: 'Fuel Low',
            description: `Fuel level is at ${fuel.toFixed(0)}% (below ${thresholds.lowFuelPercent}% threshold). Plan a refuel stop.`,
            severity: AlertSeverities.WARNING,
            location: locationLabel,
            coordinates,
            conditionKey: 'LOW_FUEL',
            sensorSnapshot: snapshot,
            isSimulated: isSim,
          })
        );
      }
    }
  }

  if (Number.isFinite(voltage) && thresholds && !telemetry.batteryPack) {
    if (voltage <= thresholds.lowBatteryVoltage) {
      if (shouldCreateAlert(existingAlerts, 'LOW_BATTERY')) {
        generated.push(
          createAlertRecord({
            category: AlertCategories.BATTERY,
            title: '12V Battery Low',
            description: `Vehicle 12V battery voltage is ${voltage.toFixed(1)} V (below ${thresholds.lowBatteryVoltage.toFixed(1)} V threshold).`,
            severity: AlertSeverities.WARNING,
            location: locationLabel,
            coordinates,
            conditionKey: 'LOW_BATTERY',
            sensorSnapshot: snapshot,
            isSimulated: isSim,
          })
        );
      }
    }
  }

  return generated;
}

export function formatRelativeTime(isoString) {
  if (!isoString) return 'Just now';
  const ts = new Date(isoString).getTime();
  if (!Number.isFinite(ts)) return 'Unknown';

  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hr ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

export default {
  AlertCategories,
  AlertSeverities,
  createAlertRecord,
  shouldCreateAlert,
  evaluateTelemetryConditions,
  formatRelativeTime,
};
