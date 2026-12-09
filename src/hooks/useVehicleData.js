import { useCockpit } from '../context/CockpitContext';

export function useVehicleData() {
  const {
    telemetry,
    derived,
    fuelHistory,
    voltageHistory,
    lastSensorUpdateAt,
    isSimulationMode,
    connectionStatus,
    enableSimulationMode,
    disableSimulationMode,
    runSimulationScenario,
    settings,
  } = useCockpit();

  return {
    telemetry,
    derived,
    fuelHistory,
    voltageHistory,
    lastSensorUpdateAt,
    isSimulationMode,
    connectionStatus,
    enableSimulationMode,
    disableSimulationMode,
    runSimulationScenario,
    settings,
  };
}

export default useVehicleData;
