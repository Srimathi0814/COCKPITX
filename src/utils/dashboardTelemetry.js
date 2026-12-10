// The receiver fits one complete sample in a default BLE notification.
export function decodeDashboardTelemetry(frame) {
  const match = /^@(\d{1,3}),(\d{1,4}),(\d{1,4}),([0-7])$/.exec(frame);
  if (!match) return null;

  const [speed, fuel, voltage, flags] = match.slice(1).map(Number);
  if (speed > 200 || fuel > 1000 || voltage > 6000) return null;

  return {
    speed,
    fuelLevel: fuel / 10,
    batteryVoltage: voltage / 10,
    batteryPack: true,
    fuelTheftAlert: Boolean(flags & 1),
    evMode: Boolean(flags & 2),
    ignitionOn: Boolean(flags & 4),
  };
}
