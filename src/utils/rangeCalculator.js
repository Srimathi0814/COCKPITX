import { DefaultVehicleProfile } from '../constants/Thresholds.js';

/**
 * Safely calculates remaining fuel in liters.
 * Formula: Remaining Fuel = Fuel Tank Capacity * Fuel Percentage / 100
 */
export function calculateRemainingFuelLiters(tankCapacityLiters, fuelPercent) {
  if (
    tankCapacityLiters === null ||
    tankCapacityLiters === undefined ||
    tankCapacityLiters === '' ||
    typeof tankCapacityLiters === 'boolean' ||
    fuelPercent === null ||
    fuelPercent === undefined ||
    fuelPercent === '' ||
    typeof fuelPercent === 'boolean'
  ) {
    return null;
  }

  const capacity = Number(tankCapacityLiters);
  const percent = Number(fuelPercent);

  if (!Number.isFinite(capacity) || capacity <= 0) {
    return null;
  }
  if (!Number.isFinite(percent) || percent < 0) {
    return null;
  }

  const clampedPercent = Math.min(100, Math.max(0, percent));
  return Number(((capacity * clampedPercent) / 100).toFixed(2));
}

/**
 * Safely calculates estimated driving range in km.
 * Formula: Estimated Range = Remaining Fuel / Average Fuel Consumption * 100
 * where Average Fuel Consumption is expressed in L/100 km.
 */
export function calculateEstimatedRangeKm({
  tankCapacityLiters,
  fuelPercent,
  avgConsumptionLPer100Km,
  fallbackConsumptionLPer100Km = DefaultVehicleProfile.baselineConsumptionLPer100Km,
}) {
  const remainingFuelLiters = calculateRemainingFuelLiters(tankCapacityLiters, fuelPercent);
  if (remainingFuelLiters === null) {
    return {
      estimatedRangeKm: null,
      remainingFuelLiters: null,
      consumptionUsedLPer100Km: null,
      usedFallbackBaseline: false,
      isEstimate: true,
      formulaNote: 'Valid tank capacity and fuel percentage required.',
    };
  }

  const primary = Number(avgConsumptionLPer100Km);
  const fallback = Number(fallbackConsumptionLPer100Km);

  let consumptionUsed = null;
  let usedFallbackBaseline = false;

  if (Number.isFinite(primary) && primary > 0) {
    consumptionUsed = primary;
  } else if (Number.isFinite(fallback) && fallback > 0) {
    consumptionUsed = fallback;
    usedFallbackBaseline = true;
  }

  if (consumptionUsed === null || consumptionUsed <= 0) {
    return {
      estimatedRangeKm: null,
      remainingFuelLiters,
      consumptionUsedLPer100Km: null,
      usedFallbackBaseline: false,
      isEstimate: true,
      formulaNote: 'Valid fuel consumption (L/100 km) required.',
    };
  }

  const rawRange = (remainingFuelLiters / consumptionUsed) * 100;
  const estimatedRangeKm = Math.max(0, Math.round(rawRange));

  return {
    estimatedRangeKm,
    remainingFuelLiters,
    consumptionUsedLPer100Km: Number(consumptionUsed.toFixed(1)),
    usedFallbackBaseline,
    isEstimate: true,
    formulaNote: usedFallbackBaseline
      ? 'Estimate using configured baseline L/100 km (insufficient trip history).'
      : 'Estimate based on recent average consumption (L/100 km).',
  };
}

export function formatConsumption(lPer100Km) {
  const val = Number(lPer100Km);
  if (!Number.isFinite(val) || val <= 0) {
    return '-- L/100 km';
  }
  return `${val.toFixed(1)} L/100 km`;
}

export default {
  calculateRemainingFuelLiters,
  calculateEstimatedRangeKm,
  formatConsumption,
};
