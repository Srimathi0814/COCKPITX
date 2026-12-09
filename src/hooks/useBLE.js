import { useCockpit } from '../context/CockpitContext';

export function useBLE() {
  const {
    pairedDevice,
    forgetPairedDevice,
    connectionStatus,
    connectedDevice,
    bleDevices,
    isScanning,
    bleError,
    bleWarning,
    bleAvailability,
    startBleScan,
    stopBleScan,
    connectToBleDevice,
    disconnectBle,
  } = useCockpit();

  return {
    pairedDevice,
    forgetPairedDevice,
    connectionStatus,
    connectedDevice,
    bleDevices,
    isScanning,
    bleError,
    bleWarning,
    bleAvailability,
    startBleScan,
    stopBleScan,
    connectToBleDevice,
    disconnectBle,
  };
}

export default useBLE;
