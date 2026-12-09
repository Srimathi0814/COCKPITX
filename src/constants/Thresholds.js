export const FuelTypes = ['Petrol', 'Diesel', 'CNG', 'Hybrid'];

export const DefaultVehicleProfile = {
  vehicleName: 'MyCar',
  tankCapacity: 50, // Liters
  fuelType: 'Petrol',
  baselineConsumptionLPer100Km: 8.5, // Consistent unit: L/100 km
};

export const DefaultThresholds = {
  lowFuelPercent: 15,
  criticalFuelPercent: 8,
  lowBatteryVoltage: 11.5,
};

export const DefaultSettings = {
  emergencyContacts: [
    {
      id: 'contact-default-1',
      name: 'Primary Contact',
      phone: '+91 9876543210',
    },
  ],
  vehicleProfile: DefaultVehicleProfile,
  thresholds: DefaultThresholds,
  soundAlerts: true,
  notificationsEnabled: true,
};

export const ThresholdBounds = {
  tankCapacity: { min: 5, max: 200 },
  lowFuelPercent: { min: 5, max: 50 },
  criticalFuelPercent: { min: 2, max: 30 },
  lowBatteryVoltage: { min: 9.0, max: 12.6 },
  baselineConsumptionLPer100Km: { min: 1.5, max: 40 },
};

export function validateThresholdSettings(thresholds, vehicleProfile) {
  const errors = [];

  if (vehicleProfile) {
    const cap = Number(vehicleProfile.tankCapacity);
    if (!Number.isFinite(cap) || cap < ThresholdBounds.tankCapacity.min || cap > ThresholdBounds.tankCapacity.max) {
      errors.push(`Tank capacity must be between ${ThresholdBounds.tankCapacity.min} and ${ThresholdBounds.tankCapacity.max} L.`);
    }
  }

  if (thresholds) {
    const lowFuel = Number(thresholds.lowFuelPercent);
    const critFuel = Number(thresholds.criticalFuelPercent);
    const lowBatt = Number(thresholds.lowBatteryVoltage);

    if (!Number.isFinite(lowFuel) || lowFuel < ThresholdBounds.lowFuelPercent.min || lowFuel > ThresholdBounds.lowFuelPercent.max) {
      errors.push(`Low fuel threshold must be between ${ThresholdBounds.lowFuelPercent.min}% and ${ThresholdBounds.lowFuelPercent.max}%.`);
    }
    if (!Number.isFinite(critFuel) || critFuel < ThresholdBounds.criticalFuelPercent.min || critFuel > ThresholdBounds.criticalFuelPercent.max) {
      errors.push(`Critical fuel threshold must be between ${ThresholdBounds.criticalFuelPercent.min}% and ${ThresholdBounds.criticalFuelPercent.max}%.`);
    }
    if (Number.isFinite(lowFuel) && Number.isFinite(critFuel) && critFuel >= lowFuel) {
      errors.push('Critical fuel percentage must be lower than Low fuel percentage.');
    }
    if (!Number.isFinite(lowBatt) || lowBatt < ThresholdBounds.lowBatteryVoltage.min || lowBatt > ThresholdBounds.lowBatteryVoltage.max) {
      errors.push(`Low battery voltage must be between ${ThresholdBounds.lowBatteryVoltage.min} V and ${ThresholdBounds.lowBatteryVoltage.max} V.`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
