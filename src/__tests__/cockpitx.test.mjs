import test from 'node:test';
import { Buffer } from 'node:buffer';
import assert from 'node:assert/strict';

import {
  calculateRemainingFuelLiters,
  calculateEstimatedRangeKm,
  formatConsumption,
} from '../utils/rangeCalculator.js';
import {
  AlertCategories,
  AlertSeverities,
  createAlertRecord,
  shouldCreateAlert,
  evaluateTelemetryConditions,
} from '../utils/alertManager.js';
import { validateThresholdSettings, DefaultThresholds, DefaultVehicleProfile } from '../constants/Thresholds.js';
import { checkRangeSufficiency, encodeDashboardNavigation, getGoogleMapsDrivingUrl } from '../services/JourneyService.js';
import SimulationService, { SimulationScenarios } from '../services/SimulationService.js';
import { deriveVehicleMetrics, createEmptyTelemetry } from '../services/VehicleDataService.js';
import { DataSourceStatus } from '../constants/BLEConfig.js';
import { decodeDashboardTelemetry } from '../utils/dashboardTelemetry.js';

test('dashboard navigation fits a BLE write and clears when the route stops', () => {
  const navigation = {
    destination: { name: 'Fuel Station' },
    currentStepIndex: 0,
    steps: [
      { modifier: 'slight left', distanceMeters: 152, roadName: 'Rue de Montréal Central' },
      { maneuverType: 'arrive', modifier: 'right', distanceMeters: 0 },
    ],
  };
  const turn = encodeDashboardNavigation(navigation);
  assert.equal(turn, 'NL00152Rue de Montre');
  assert.equal(Buffer.byteLength(turn), 20);
  assert.equal(encodeDashboardNavigation({ ...navigation, currentStepIndex: 1 }), 'NA00000Fuel Station');
  assert.equal(encodeDashboardNavigation(null), 'N0');
});

test('dashboard range selection switches between fuel and EV estimates', () => {
  const fuel = deriveVehicleMetrics(decodeDashboardTelemetry('@60,780,3600,4')).rangeInfo;
  const electric = deriveVehicleMetrics(decodeDashboardTelemetry('@60,780,3600,6')).rangeInfo;
  assert.ok(fuel.estimatedRangeKm > electric.estimatedRangeKm);
  assert.equal(electric.rangeMode, 'ev');
  assert.equal(electric.batteryChargePercent, 50);
  assert.equal(electric.estimatedRangeKm, 200);
});

test('fuel-station directions target the station coordinates in driving mode', () => {
  const url = new URL(getGoogleMapsDrivingUrl({ latitude: 11.01, longitude: 76.95 }));
  assert.equal(url.pathname, '/maps/dir/');
  assert.equal(url.searchParams.get('destination'), '11.01,76.95');
  assert.equal(url.searchParams.get('travelmode'), 'driving');
  assert.equal(url.searchParams.get('dir_action'), 'navigate');
  assert.equal(url.searchParams.has('origin'), false);
  assert.equal(getGoogleMapsDrivingUrl({ latitude: 100, longitude: 76.95 }), null);
});

test('dashboard BLE frames preserve pack voltage and reject invalid samples', () => {
  const packet = decodeDashboardTelemetry('@200,1000,4200,7');
  assert.deepEqual(packet, {
    speed: 200,
    fuelLevel: 100,
    batteryVoltage: 420,
    batteryPack: true,
    fuelTheftAlert: true,
    evMode: true,
    ignitionOn: true,
  });
  assert.equal(deriveVehicleMetrics(packet).batteryCondition, 'Pack Voltage');
  assert.equal(decodeDashboardTelemetry('@201,1000,4200,7'), null);
  assert.equal(decodeDashboardTelemetry('@200,1001,4200,7'), null);
  assert.equal(decodeDashboardTelemetry('@200,1000,6001,7'), null);
  assert.equal(decodeDashboardTelemetry('@200,1000,4200,8'), null);
  assert.equal(decodeDashboardTelemetry('@200,1000,4200'), null);
});

test('rangeCalculator computes remaining fuel and estimated range accurately', () => {
  assert.equal(calculateRemainingFuelLiters(50, 50), 25);
  assert.equal(calculateRemainingFuelLiters(50, 0), 0);
  assert.equal(calculateRemainingFuelLiters(0, 50), null);
  assert.equal(calculateRemainingFuelLiters(50, -10), null);
  assert.equal(calculateRemainingFuelLiters(50, NaN), null);

  const range = calculateEstimatedRangeKm({
    tankCapacityLiters: 50,
    fuelPercent: 68,
    avgConsumptionLPer100Km: 8.5,
  });
  // 50 * 0.68 = 34 L; 34 / 8.5 * 100 = 400 km
  assert.equal(range.remainingFuelLiters, 34);
  assert.equal(range.estimatedRangeKm, 400);
  assert.equal(range.usedFallbackBaseline, false);
  assert.equal(range.isEstimate, true);

  const fallbackRange = calculateEstimatedRangeKm({
    tankCapacityLiters: 50,
    fuelPercent: 50,
    avgConsumptionLPer100Km: null,
    fallbackConsumptionLPer100Km: 10,
  });
  assert.equal(fallbackRange.estimatedRangeKm, 250);
  assert.equal(fallbackRange.usedFallbackBaseline, true);

  assert.equal(formatConsumption(8.5), '8.5 L/100 km');
  assert.equal(formatConsumption(0), '-- L/100 km');
});

test('validateThresholdSettings enforces safe bounds and ordering', () => {
  const valid = validateThresholdSettings(DefaultThresholds, DefaultVehicleProfile);
  assert.equal(valid.valid, true);

  const invalidOrder = validateThresholdSettings(
    { lowFuelPercent: 10, criticalFuelPercent: 15, lowBatteryVoltage: 11.5 },
    DefaultVehicleProfile
  );
  assert.equal(invalidOrder.valid, false);

  const invalidTank = validateThresholdSettings(DefaultThresholds, { tankCapacity: 2 });
  assert.equal(invalidTank.valid, false);
});

test('alertManager deduplicates unchanged conditions and evaluates telemetry', () => {
  const existing = [
    createAlertRecord({
      category: AlertCategories.FUEL,
      title: 'Fuel Low',
      description: 'Fuel low',
      severity: AlertSeverities.WARNING,
      conditionKey: 'LOW_FUEL',
    }),
  ];

  // Unresolved alert with same conditionKey must be blocked
  assert.equal(shouldCreateAlert(existing, 'LOW_FUEL'), false);

  // Different conditionKey is allowed
  assert.equal(shouldCreateAlert(existing, 'LOW_BATTERY'), true);

  // Critical fuel and low battery evaluation
  const generated = evaluateTelemetryConditions({
    telemetry: {
      fuelLevel: 6,
      batteryVoltage: 11.1,
      speed: 40,
      temperature: 70,
      isSimulated: true,
      source: DataSourceStatus.SIMULATION,
    },
    thresholds: DefaultThresholds,
    existingAlerts: [],
    locationLabel: 'Main Road',
  });

  assert.equal(generated.length, 2);
  assert.equal(generated[0].category, AlertCategories.FUEL);
  assert.equal(generated[0].severity, AlertSeverities.CRITICAL);
  assert.equal(generated[1].category, AlertCategories.BATTERY);
});

test('JourneyService checks range sufficiency with clear refuel warnings', () => {
  const insufficient = checkRangeSufficiency({
    estimatedRangeKm: 60,
    destinationDistanceKm: 85,
  });
  assert.equal(insufficient.sufficient, false);
  assert.match(insufficient.warningMessage, /85 km away.*60 km/i);

  const sufficient = checkRangeSufficiency({
    estimatedRangeKm: 320,
    destinationDistanceKm: 45,
  });
  assert.equal(sufficient.sufficient, true);
  assert.equal(sufficient.warningMessage, null);
});

test('SimulationService covers all 13 scenarios without mixing hardware status', () => {
  assert.equal(Object.keys(SimulationScenarios).length, 13);

  SimulationService.applyScenario('CRITICAL_FUEL');
  let snap = SimulationService.getSnapshot();
  assert.equal(snap.telemetry.fuelLevel, 6);
  assert.equal(snap.telemetry.isSimulated, true);
  assert.equal(snap.telemetry.source, DataSourceStatus.SIMULATION);

  SimulationService.applyScenario('LOW_BATTERY');
  snap = SimulationService.getSnapshot();
  assert.equal(snap.telemetry.batteryVoltage, 11.2);

  const sosOutcome = SimulationService.applyScenario('ACCIDENT_ALERT');
  assert.equal(sosOutcome.action, 'TRIGGER_SOS_DEMO');

  const theftOutcome = SimulationService.applyScenario('FUEL_THEFT_ALERT');
  assert.equal(theftOutcome.action, 'TRIGGER_FUEL_THEFT_DEMO');
});

test('VehicleDataService handles disconnected empty telemetry safely', () => {
  const empty = createEmptyTelemetry(DataSourceStatus.DISCONNECTED);
  const derived = deriveVehicleMetrics(empty);
  assert.equal(derived.fuelStatus, 'unavailable');
  assert.equal(derived.batteryCondition, 'Unavailable');
  assert.equal(derived.rangeInfo.estimatedRangeKm, null);
});
