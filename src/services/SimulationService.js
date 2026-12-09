import { DataSourceStatus } from '../constants/BLEConfig.js';
import { DefaultVehicleProfile } from '../constants/Thresholds.js';

export const SimulationScenarios = {
  NORMAL_FUEL: {
    id: 'NORMAL_FUEL',
    label: 'Normal Fuel Level (78%)',
    category: 'Fuel',
  },
  LOW_FUEL: {
    id: 'LOW_FUEL',
    label: 'Low Fuel Warning (13%)',
    category: 'Fuel',
  },
  CRITICAL_FUEL: {
    id: 'CRITICAL_FUEL',
    label: 'Critical Fuel Mode (6%)',
    category: 'Fuel',
  },
  NORMAL_BATTERY: {
    id: 'NORMAL_BATTERY',
    label: 'Normal 12V Battery (14.2 V)',
    category: 'Battery',
  },
  LOW_BATTERY: {
    id: 'LOW_BATTERY',
    label: 'Low 12V Battery (11.2 V)',
    category: 'Battery',
  },
  BLE_DISCONNECT: {
    id: 'BLE_DISCONNECT',
    label: 'Simulate BLE Disconnection',
    category: 'BLE',
  },
  BLE_RECONNECT: {
    id: 'BLE_RECONNECT',
    label: 'Simulate BLE Reconnection',
    category: 'BLE',
  },
  JOURNEY_SUFFICIENT_RANGE: {
    id: 'JOURNEY_SUFFICIENT_RANGE',
    label: 'Journey: Sufficient Range',
    category: 'Journey',
  },
  JOURNEY_INSUFFICIENT_RANGE: {
    id: 'JOURNEY_INSUFFICIENT_RANGE',
    label: 'Journey: Insufficient Range',
    category: 'Journey',
  },
  ACCIDENT_ALERT: {
    id: 'ACCIDENT_ALERT',
    label: 'Accident Alert & SOS Countdown',
    category: 'Safety',
  },
  FUEL_THEFT_ALERT: {
    id: 'FUEL_THEFT_ALERT',
    label: 'Fuel Theft Alert (Demo)',
    category: 'Security',
  },
  EMERGENCY_COUNTDOWN: {
    id: 'EMERGENCY_COUNTDOWN',
    label: 'Trigger 10s SOS Countdown',
    category: 'Safety',
  },
  EMERGENCY_CANCELLED: {
    id: 'EMERGENCY_CANCELLED',
    label: 'Simulate SOS Cancellation',
    category: 'Safety',
  },
};

function buildInitialHistory() {
  const now = Date.now();
  const fuelPoints = [
    { label: '2h', value: 86, timestamp: new Date(now - 120 * 60000).toISOString() },
    { label: '1.5h', value: 84, timestamp: new Date(now - 90 * 60000).toISOString() },
    { label: '1h', value: 81, timestamp: new Date(now - 60 * 60000).toISOString() },
    { label: '30m', value: 79, timestamp: new Date(now - 30 * 60000).toISOString() },
    { label: 'Now', value: 78, timestamp: new Date(now).toISOString() },
  ];
  const voltagePoints = [
    { label: '2h', value: 14.1, timestamp: new Date(now - 120 * 60000).toISOString() },
    { label: '1.5h', value: 14.3, timestamp: new Date(now - 90 * 60000).toISOString() },
    { label: '1h', value: 14.0, timestamp: new Date(now - 60 * 60000).toISOString() },
    { label: '30m', value: 14.2, timestamp: new Date(now - 30 * 60000).toISOString() },
    { label: 'Now', value: 14.2, timestamp: new Date(now).toISOString() },
  ];
  return { fuelPoints, voltagePoints };
}

class SimulationServiceImpl {
  constructor() {
    this.enabled = false;
    this.timer = null;
    this.listeners = new Set();
    const history = buildInitialHistory();
    this.fuelHistory = history.fuelPoints;
    this.voltageHistory = history.voltagePoints;

    this.state = {
      fuelLevel: 78,
      batteryVoltage: 14.2,
      batteryCurrent: 2.1,
      temperature: 72,
      speed: 72,
      avgConsumptionLPer100Km: DefaultVehicleProfile.baselineConsumptionLPer100Km,
      timestamp: new Date().toISOString(),
      source: DataSourceStatus.SIMULATION,
      isSimulated: true,
      supportedFields: {
        fuelLevel: true,
        batteryVoltage: true,
        speed: true,
        temperature: true,
        batteryCurrent: true,
        accidentDetected: false, // Simulation demo only unless ESP32 crash sensor is attached
        fuelTheftAlert: false,   // Simulation demo only unless ESP32 tamper sensor is attached
      },
    };
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  _emit() {
    const snapshot = this.getSnapshot();
    this.listeners.forEach((cb) => {
      try {
        cb(snapshot);
      } catch (err) {
        console.warn('[SimulationService] Listener error:', err?.message);
      }
    });
  }

  getSnapshot() {
    return {
      telemetry: { ...this.state },
      fuelHistory: [...this.fuelHistory],
      voltageHistory: [...this.voltageHistory],
    };
  }

  start() {
    this.enabled = true;
    if (this.timer) clearInterval(this.timer);
    this._emit();
    this.timer = setInterval(() => {
      if (!this.enabled) return;
      this._tick();
    }, 3500);
  }

  stop() {
    this.enabled = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  _tick() {
    const speedDelta = Math.round((Math.random() - 0.48) * 6);
    const nextSpeed = Math.max(0, Math.min(125, this.state.speed + speedDelta));
    const fuelDrain = nextSpeed > 5 ? 0.08 : 0.01;
    const nextFuel = Math.max(1, Number((this.state.fuelLevel - fuelDrain).toFixed(1)));
    const voltageNoise = (Math.random() - 0.5) * 0.14;
    const nextVoltage = Number(Math.max(10.5, Math.min(14.7, this.state.batteryVoltage + voltageNoise)).toFixed(2));
    const tempDelta = (Math.random() - 0.5) * 1.2;
    const nextTemp = Math.round(Math.max(35, Math.min(98, this.state.temperature + tempDelta)));

    this.state = {
      ...this.state,
      fuelLevel: nextFuel,
      batteryVoltage: nextVoltage,
      temperature: nextTemp,
      speed: nextSpeed,
      timestamp: new Date().toISOString(),
    };

    this._appendHistoryPoint(nextFuel, nextVoltage);
    this._emit();
  }

  _appendHistoryPoint(fuel, voltage) {
    const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    this.fuelHistory = [...this.fuelHistory.slice(-11), { label: nowLabel, value: fuel, timestamp: new Date().toISOString() }];
    this.voltageHistory = [...this.voltageHistory.slice(-11), { label: nowLabel, value: voltage, timestamp: new Date().toISOString() }];
  }

  applyScenario(scenarioId) {
    const nowIso = new Date().toISOString();
    switch (scenarioId) {
      case 'NORMAL_FUEL':
        this.state = { ...this.state, fuelLevel: 78, speed: 72, timestamp: nowIso };
        this._appendHistoryPoint(78, this.state.batteryVoltage);
        this._emit();
        return { action: 'TELEMETRY_UPDATED' };

      case 'LOW_FUEL':
        this.state = { ...this.state, fuelLevel: 13, speed: 58, timestamp: nowIso };
        this._appendHistoryPoint(13, this.state.batteryVoltage);
        this._emit();
        return { action: 'TELEMETRY_UPDATED' };

      case 'CRITICAL_FUEL':
        this.state = { ...this.state, fuelLevel: 6, speed: 42, timestamp: nowIso };
        this._appendHistoryPoint(6, this.state.batteryVoltage);
        this._emit();
        return { action: 'TELEMETRY_UPDATED' };

      case 'NORMAL_BATTERY':
        this.state = { ...this.state, batteryVoltage: 14.2, batteryCurrent: 2.1, timestamp: nowIso };
        this._appendHistoryPoint(this.state.fuelLevel, 14.2);
        this._emit();
        return { action: 'TELEMETRY_UPDATED' };

      case 'LOW_BATTERY':
        this.state = { ...this.state, batteryVoltage: 11.2, batteryCurrent: -1.4, timestamp: nowIso };
        this._appendHistoryPoint(this.state.fuelLevel, 11.2);
        this._emit();
        return { action: 'TELEMETRY_UPDATED' };

      case 'BLE_DISCONNECT':
        return { action: 'SIM_BLE_DISCONNECT' };

      case 'BLE_RECONNECT':
        return { action: 'SIM_BLE_RECONNECT' };

      case 'JOURNEY_SUFFICIENT_RANGE':
        this.state = { ...this.state, fuelLevel: 78, avgConsumptionLPer100Km: 8.5, timestamp: nowIso };
        this._appendHistoryPoint(78, this.state.batteryVoltage);
        this._emit();
        return { action: 'SIM_JOURNEY', sufficient: true, destinationDistanceKm: 45 };

      case 'JOURNEY_INSUFFICIENT_RANGE':
        this.state = { ...this.state, fuelLevel: 10, avgConsumptionLPer100Km: 8.5, timestamp: nowIso };
        this._appendHistoryPoint(10, this.state.batteryVoltage);
        this._emit();
        return { action: 'SIM_JOURNEY', sufficient: false, destinationDistanceKm: 85 };

      case 'ACCIDENT_ALERT':
      case 'EMERGENCY_COUNTDOWN':
        return { action: 'TRIGGER_SOS_DEMO' };

      case 'EMERGENCY_CANCELLED':
        return { action: 'CANCEL_SOS_DEMO' };

      case 'FUEL_THEFT_ALERT':
        return { action: 'TRIGGER_FUEL_THEFT_DEMO' };

      default:
        return { action: 'NONE' };
    }
  }
}

export const SimulationService = new SimulationServiceImpl();
export default SimulationService;
