import { DataSourceStatus } from '../constants/BLEConfig.js';
import { DefaultSettings } from '../constants/Thresholds.js';
import { calculateEstimatedRangeKm } from '../utils/rangeCalculator.js';
import {
  AlertCategories,
  AlertSeverities,
  createAlertRecord,
  evaluateTelemetryConditions,
  shouldCreateAlert,
} from '../utils/alertManager.js';

export function createEmptyTelemetry(status = DataSourceStatus.DATA_UNAVAILABLE) {
  return {
    fuelLevel: null,
    batteryVoltage: null,
    batteryCurrent: null,
    temperature: null,
    speed: null,
    avgConsumptionLPer100Km: null,
    timestamp: null,
    source: status,
    isSimulated: false,
    supportedFields: {
      fuelLevel: false,
      batteryVoltage: false,
      speed: false,
      temperature: false,
      batteryCurrent: false,
      accidentDetected: false,
      fuelTheftAlert: false,
    },
  };
}

export function deriveVehicleMetrics(telemetry, settings = DefaultSettings) {
  const profile = settings?.vehicleProfile || DefaultSettings.vehicleProfile;
  const thresholds = settings?.thresholds || DefaultSettings.thresholds;

  const fuelLevel = telemetry?.fuelLevel;
  const batteryVoltage = telemetry?.batteryVoltage;

  const rangeInfo = calculateEstimatedRangeKm({
    tankCapacityLiters: profile.tankCapacity,
    fuelPercent: fuelLevel,
    avgConsumptionLPer100Km: telemetry?.avgConsumptionLPer100Km,
    fallbackConsumptionLPer100Km: profile.baselineConsumptionLPer100Km,
  });

  let fuelStatus = 'unavailable';
  if (Number.isFinite(fuelLevel)) {
    if (fuelLevel <= thresholds.criticalFuelPercent) {
      fuelStatus = 'critical';
    } else if (fuelLevel <= thresholds.lowFuelPercent) {
      fuelStatus = 'low';
    } else {
      fuelStatus = 'normal';
    }
  }

  let batteryCondition = 'Unavailable';
  let isLowBattery = false;
  if (Number.isFinite(batteryVoltage)) {
    if (telemetry.batteryPack) {
      batteryCondition = 'Pack Voltage';
    } else if (batteryVoltage <= thresholds.lowBatteryVoltage) {
      batteryCondition = 'Low Voltage';
      isLowBattery = true;
    } else if (batteryVoltage >= 13.4) {
      batteryCondition = 'Charging / Healthy';
    } else {
      batteryCondition = 'Normal';
    }
  }

  return {
    rangeInfo,
    fuelStatus,
    isCriticalFuel: fuelStatus === 'critical',
    isLowFuel: fuelStatus === 'low' || fuelStatus === 'critical',
    batteryCondition,
    isLowBattery,
  };
}

export function buildAlertsFromTelemetry({
  telemetry,
  settings,
  existingAlerts,
  locationLabel,
  coordinates,
}) {
  if (!telemetry) return [];
  return evaluateTelemetryConditions({
    telemetry,
    thresholds: settings?.thresholds || DefaultSettings.thresholds,
    existingAlerts,
    locationLabel,
    coordinates,
  });
}

export function buildSystemAlert({
  category,
  title,
  description,
  severity = AlertSeverities.INFO,
  location = 'Vehicle System',
  coordinates = null,
  conditionKey = null,
  existingAlerts = [],
  isSimulated = false,
  isDemoFeature = false,
}) {
  if (conditionKey && !shouldCreateAlert(existingAlerts, conditionKey, 15000)) {
    return null;
  }
  return createAlertRecord({
    category,
    title,
    description,
    severity,
    location,
    coordinates,
    conditionKey,
    isSimulated,
    isDemoFeature,
  });
}

export { AlertCategories, AlertSeverities };
