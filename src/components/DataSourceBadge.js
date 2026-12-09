import React from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import { Bluetooth, BluetoothOff, Cpu, RefreshCw } from 'lucide-react-native';
import Colors, { Radii } from '../constants/Colors';
import { DataSourceStatus } from '../constants/BLEConfig';

export function DataSourceBadge({
  connectionStatus,
  isSimulationMode,
  deviceName,
  lastSensorUpdateAt,
  onPress,
}) {
  let label = 'Disconnected';
  let color = Colors.criticalRed;
  let Icon = BluetoothOff;

  if (isSimulationMode || connectionStatus === DataSourceStatus.SIMULATION) {
    label = 'SIMULATION MODE';
    color = Colors.accentOrange;
    Icon = Cpu;
  } else if (connectionStatus === DataSourceStatus.LIVE_BLE) {
    label = deviceName ? `Connected • ${deviceName}` : 'Connected';
    color = Colors.successGreen;
    Icon = Bluetooth;
  } else if (connectionStatus === DataSourceStatus.CONNECTING) {
    label = 'Connecting...';
    color = Colors.warningYellow;
    Icon = RefreshCw;
  } else if (connectionStatus === DataSourceStatus.RECONNECTING) {
    label = 'Reconnecting...';
    color = Colors.warningYellow;
    Icon = RefreshCw;
  } else if (connectionStatus === DataSourceStatus.DATA_UNAVAILABLE) {
    label = 'Data Unavailable';
    color = Colors.mutedText;
    Icon = BluetoothOff;
  }

  const timeLabel = lastSensorUpdateAt
    ? new Date(lastSensorUpdateAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : null;

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      disabled={!onPress}
      style={[styles.pill, { backgroundColor: `${color}18`, borderColor: `${color}45` }]}
    >
      <Icon size={13} color={color} />
      <Text style={[styles.text, { color }]} numberOfLines={1}>
        {label}
      </Text>
      {timeLabel ? <Text style={styles.time}>• {timeLabel}</Text> : null}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    borderWidth: 1,
    gap: 5,
    maxWidth: '72%',
  },
  text: {
    fontSize: 11.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  time: {
    color: Colors.secondaryText,
    fontSize: 10,
  },
});

export default DataSourceBadge;
