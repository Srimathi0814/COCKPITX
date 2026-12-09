import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AlertCircle,
  Bluetooth,
  BluetoothSearching,
  CheckCircle2,
  ScanLine,
  Signal,
  Wifi,
} from 'lucide-react-native';
import Colors, { Radii, Shadows, Spacing } from '../constants/Colors';
import { DataSourceStatus } from '../constants/BLEConfig';
import { useCockpit } from '../context/CockpitContext';
import CockpitLogo from '../components/CockpitLogo';
import VehicleDisplay from '../components/VehicleDisplay';

function SignalStrengthBars({ rssi }) {
  const bars = rssi >= -60 ? 3 : rssi >= -75 ? 2 : 1;
  return (
    <View style={styles.signalBars}>
      {[1, 2, 3].map((level) => (
        <View
          key={level}
          style={[
            styles.signalBar,
            {
              height: 5 + level * 4,
              backgroundColor: level <= bars ? Colors.accentOrange : 'rgba(255,255,255,0.18)',
            },
          ]}
        />
      ))}
    </View>
  );
}

export function ConnectScreen({ navigation }) {
  const {
    pairedDevice,
    connectionStatus,
    connectedDevice,
    bleDevices,
    isScanning,
    bleError,
    bleAvailability,
    startBleScan,
    stopBleScan,
    connectToBleDevice,
    disconnectBle,
    enableSimulationMode,
  } = useCockpit();

  const [connectingId, setConnectingId] = useState(null);
  const autoConnectTriedRef = useRef(false);

  // Attempt auto-connect once on launch if a previously paired device exists & native BLE is ready
  useEffect(() => {
    if (autoConnectTriedRef.current) return;
    autoConnectTriedRef.current = true;
    if (pairedDevice?.id && bleAvailability?.available && connectionStatus === DataSourceStatus.DISCONNECTED) {
      let cancelled = false;
      (async () => {
        const res = await connectToBleDevice(pairedDevice.id);
        if (!cancelled && res.ok) {
          navigation.replace('MainTabs');
        }
      })();
      return () => {
        cancelled = true;
      };
    }
    return undefined;
  }, [pairedDevice, bleAvailability, connectionStatus, connectToBleDevice, navigation]);

  const handleScan = async () => {
    if (isScanning) {
      stopBleScan();
      return;
    }
    await startBleScan();
  };

  const handleSelectDevice = async (device) => {
    setConnectingId(device.id);
    const res = await connectToBleDevice(device.id);
    setConnectingId(null);
    if (res.ok) {
      navigation.replace('MainTabs');
    }
  };

  const handleSkipOffline = () => {
    stopBleScan();
    enableSimulationMode();
    navigation.replace('MainTabs');
  };

  const isConnecting = connectionStatus === DataSourceStatus.CONNECTING || Boolean(connectingId);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.logoSection}>
          <CockpitLogo size="lg" showTagline />
        </View>

        <VehicleDisplay height={122} style={styles.vehicleHero} />

        <Text style={styles.heading}>Connect to your{'\n'}COCKPITX</Text>

        {/* Primary Orange Scan Button */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handleScan}
          style={[styles.scanButton, isScanning && styles.scanButtonActive]}
        >
          {isScanning ? (
            <BluetoothSearching size={20} color="#FFFFFF" />
          ) : (
            <ScanLine size={20} color="#FFFFFF" />
          )}
          <Text style={styles.scanButtonText}>
            {isScanning ? 'Stop Scanning' : 'Scan'}
          </Text>
        </TouchableOpacity>

        {/* Paired / Connected Quick Banner */}
        {connectedDevice ? (
          <View style={styles.connectedBanner}>
            <View style={styles.connectedInfo}>
              <CheckCircle2 size={18} color={Colors.successGreen} />
              <Text style={styles.connectedText}>Connected to {connectedDevice.name}</Text>
            </View>
            <View style={styles.connectedActions}>
              <TouchableOpacity
                onPress={() => navigation.replace('MainTabs')}
                style={styles.enterBtn}
              >
                <Text style={styles.enterBtnText}>Open Cockpit</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={disconnectBle} style={styles.discBtn}>
                <Text style={styles.discBtnText}>Disconnect</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : null}

        {pairedDevice && !connectedDevice ? (
          <TouchableOpacity
            activeOpacity={0.82}
            onPress={() => handleSelectDevice(pairedDevice)}
            style={styles.pairedCard}
          >
            <Bluetooth size={16} color={Colors.accentOrange} />
            <Text style={styles.pairedText}>
              Reconnect last device: <Text style={styles.pairedName}>{pairedDevice.name}</Text>
            </Text>
          </TouchableOpacity>
        ) : null}

        {/* Error / Availability Notice */}
        {bleError || !bleAvailability?.available ? (
          <View style={styles.noticeBox}>
            <AlertCircle size={17} color={Colors.accentOrange} />
            <Text style={styles.noticeText}>
              {bleError || bleAvailability?.reason}
            </Text>
          </View>
        ) : null}

        {/* Nearby Devices Section */}
        <View style={styles.devicesSection}>
          <Text style={styles.sectionLabel}>Nearby Devices:</Text>

          {bleDevices.length === 0 ? (
            <View style={styles.emptyListBox}>
              <Wifi size={20} color={Colors.mutedText} />
              <Text style={styles.emptyListText}>
                {isScanning
                  ? 'Listening for ESP32 BLE beacons...'
                  : 'Press Scan to discover nearby ESP32_COCKPITX devices, or use Offline Mode below.'}
              </Text>
            </View>
          ) : (
            bleDevices.map((device) => {
              const busy = connectingId === device.id;
              return (
                <TouchableOpacity
                  key={device.id}
                  activeOpacity={0.82}
                  disabled={isConnecting}
                  onPress={() => handleSelectDevice(device)}
                  style={[styles.deviceCard, device.isESP32 && styles.espCard]}
                >
                  <View style={styles.deviceLeft}>
                    <Signal size={18} color={device.isESP32 ? Colors.accentOrange : Colors.secondaryText} />
                    <View style={styles.deviceMeta}>
                      <Text style={styles.deviceName}>{device.name}</Text>
                      <Text style={styles.deviceSub}>
                        {device.isESP32 ? 'COCKPITX ESP32 Module' : 'BLE Peripheral'} • {device.rssi} dBm
                      </Text>
                    </View>
                  </View>

                  {busy ? (
                    <ActivityIndicator size="small" color={Colors.accentOrange} />
                  ) : (
                    <SignalStrengthBars rssi={device.rssi} />
                  )}
                </TouchableOpacity>
              );
            })
          )}
        </View>

        {isScanning || isConnecting ? (
          <View style={styles.searchingRow}>
            <ActivityIndicator size="small" color={Colors.accentOrange} />
            <Text style={styles.searchingText}>
              {isConnecting ? 'Discovering GATT services...' : 'Searching...'}
            </Text>
          </View>
        ) : null}

        {/* Skip / Offline Mode */}
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={handleSkipOffline}
          style={styles.skipButton}
        >
          <Text style={styles.skipText}>Skip, use offline mode</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xxl,
    alignItems: 'center',
  },
  logoSection: {
    marginTop: Spacing.sm,
  },
  vehicleHero: {
    marginTop: Spacing.xs,
    marginBottom: Spacing.xs,
  },
  heading: {
    color: Colors.primaryText,
    fontSize: 23,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 30,
    marginBottom: Spacing.lg,
  },
  scanButton: {
    width: '100%',
    height: 54,
    borderRadius: Radii.md,
    backgroundColor: Colors.accentOrange,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    ...Shadows.orangeGlow,
  },
  scanButtonActive: {
    backgroundColor: '#D96B27',
  },
  scanButtonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
  connectedBanner: {
    width: '100%',
    backgroundColor: Colors.successGreenSoft,
    borderWidth: 1,
    borderColor: 'rgba(74, 222, 128, 0.35)',
    borderRadius: Radii.md,
    padding: Spacing.md,
    marginTop: Spacing.md,
  },
  connectedInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  connectedText: {
    color: Colors.successGreen,
    fontWeight: '700',
    fontSize: 14,
  },
  connectedActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: Spacing.sm,
  },
  enterBtn: {
    backgroundColor: Colors.successGreen,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radii.sm,
  },
  enterBtnText: {
    color: '#090B0F',
    fontWeight: '700',
    fontSize: 13,
  },
  discBtn: {
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radii.sm,
  },
  discBtnText: {
    color: Colors.primaryText,
    fontWeight: '600',
    fontSize: 13,
  },
  pairedCard: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.accentOrangeSoft,
    borderWidth: 1,
    borderColor: Colors.accentOrangeBorder,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    marginTop: Spacing.md,
  },
  pairedText: {
    color: Colors.lightOrange,
    fontSize: 13,
  },
  pairedName: {
    color: Colors.primaryText,
    fontWeight: '700',
  },
  noticeBox: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: Colors.cardSurface,
    borderWidth: 1,
    borderColor: Colors.accentOrangeBorder,
    borderRadius: Radii.md,
    padding: Spacing.md,
    marginTop: Spacing.md,
  },
  noticeText: {
    color: Colors.secondaryText,
    fontSize: 12,
    lineHeight: 17,
    flex: 1,
  },
  devicesSection: {
    width: '100%',
    marginTop: Spacing.xl,
  },
  sectionLabel: {
    color: Colors.secondaryText,
    fontSize: 13.5,
    fontWeight: '600',
    marginBottom: Spacing.sm,
  },
  emptyListBox: {
    backgroundColor: Colors.cardSurface,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: Radii.md,
    padding: Spacing.lg,
    alignItems: 'center',
    gap: 8,
  },
  emptyListText: {
    color: Colors.secondaryText,
    fontSize: 12.5,
    textAlign: 'center',
    lineHeight: 18,
  },
  deviceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.cardSurface,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 14,
    marginBottom: Spacing.sm,
  },
  espCard: {
    borderColor: Colors.accentOrangeBorder,
  },
  deviceLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  deviceMeta: {
    flex: 1,
  },
  deviceName: {
    color: Colors.primaryText,
    fontSize: 15,
    fontWeight: '700',
  },
  deviceSub: {
    color: Colors.secondaryText,
    fontSize: 11.5,
    marginTop: 2,
  },
  signalBars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
  },
  signalBar: {
    width: 4,
    borderRadius: 2,
  },
  searchingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: Spacing.md,
  },
  searchingText: {
    color: Colors.secondaryText,
    fontSize: 13,
    fontWeight: '500',
  },
  skipButton: {
    marginTop: Spacing.xxl,
    paddingVertical: 10,
    paddingHorizontal: 18,
  },
  skipText: {
    color: Colors.accentOrange,
    fontSize: 14.5,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
});

export default ConnectScreen;
