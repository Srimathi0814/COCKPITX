import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AlertTriangle,
  CornerUpRight,
  Fuel,
  Gauge,
  Settings as SettingsIcon,
  ShieldAlert,
  SlidersHorizontal,
  Thermometer,
} from 'lucide-react-native';
import Colors, { Radii, Spacing } from '../constants/Colors';
import { useCockpit } from '../context/CockpitContext';
import { formatRelativeTime } from '../utils/alertManager';
import { formatTurnDistance } from '../services/JourneyService';
import DataSourceBadge from '../components/DataSourceBadge';
import FuelGauge from '../components/FuelGauge';
import BatteryCard from '../components/BatteryCard';
import VehicleDisplay from '../components/VehicleDisplay';
import DemoScenariosModal from '../components/DemoScenariosModal';

export function HomeScreen({ navigation }) {
  const {
    settings,
    connectionStatus,
    connectedDevice,
    isSimulationMode,
    telemetry,
    derived,
    lastSensorUpdateAt,
    alerts,
    activeNavigation,
    runSimulationScenario,
    triggerSOS,
  } = useCockpit();

  const [demoModalVisible, setDemoModalVisible] = useState(false);

  const lastAlert = alerts[0] || null;
  const activeStep = activeNavigation?.steps?.[activeNavigation.currentStepIndex] || null;

  const hasTemp =
    telemetry?.supportedFields?.temperature && Number.isFinite(telemetry?.temperature);
  const hasSpeed =
    telemetry?.supportedFields?.speed && Number.isFinite(telemetry?.speed);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Header */}
        <View style={styles.header}>
          <DataSourceBadge
            connectionStatus={connectionStatus}
            isSimulationMode={isSimulationMode}
            deviceName={connectedDevice?.name}
            lastSensorUpdateAt={lastSensorUpdateAt}
            onPress={() => navigation.navigate('Connect')}
          />

          <View style={styles.headerRight}>
            <TouchableOpacity
              onPress={() => setDemoModalVisible(true)}
              style={styles.iconBtn}
              accessibilityLabel="Simulation Demo Scenarios"
            >
              <SlidersHorizontal size={17} color={Colors.accentOrange} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => navigation.navigate('Settings')}
              style={styles.iconBtn}
              accessibilityLabel="Settings"
            >
              <SettingsIcon size={18} color={Colors.primaryText} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Vehicle identity subtitle */}
        <View style={styles.brandBar}>
          <Text style={styles.vehicleName}>
            {settings?.vehicleProfile?.vehicleName || 'MyCar'} • {settings?.vehicleProfile?.fuelType || 'Petrol'}
          </Text>
          <Text style={styles.sourceLabel}>
            {isSimulationMode
              ? 'Simulated Telemetry'
              : connectedDevice
              ? 'Live ESP32 Hardware'
              : 'No Hardware Linked'}
          </Text>
        </View>

        {/* Large Animated Semicircular Fuel Gauge */}
        <View style={styles.gaugeSection}>
          <FuelGauge
            fuelPercent={telemetry?.fuelLevel}
            fuelStatus={derived.fuelStatus}
            estimatedRangeKm={derived.rangeInfo.estimatedRangeKm}
            rangeMode={derived.rangeInfo.rangeMode}
            remainingLiters={derived.rangeInfo.remainingFuelLiters}
            tankCapacity={settings?.vehicleProfile?.tankCapacity || 50}
          />
        </View>

        {/* Battery & Temperature Row */}
        <View style={styles.pairRow}>
          <BatteryCard
            batteryPack={telemetry?.batteryPack}
            compact
            voltage={telemetry?.batteryVoltage}
            condition={derived.batteryCondition}
            isLowBattery={derived.isLowBattery}
          />

          <View style={styles.tempCard}>
            <Thermometer
              size={20}
              color={hasTemp ? Colors.accentOrange : Colors.mutedText}
            />
            <Text style={styles.tempValue}>
              {hasTemp ? `${Math.round(telemetry.temperature)}°C` : 'N/A'}
            </Text>
            <Text style={styles.tempLabel}>Temp</Text>
            <Text style={styles.tempSub}>
              {hasTemp ? 'Sensor active' : 'Not supported'}
            </Text>
          </View>
        </View>

        {/* Vehicle Speed Readout */}
        <View style={styles.speedCard}>
          <Gauge size={22} color={hasSpeed ? Colors.secondaryText : Colors.mutedText} />
          <Text style={styles.speedValue}>
            {hasSpeed ? Math.round(telemetry.speed) : '--'}
          </Text>
          <Text style={styles.speedUnit}>km/h</Text>
        </View>

        {/* Critical Fuel Mode Banner */}
        {derived.isCriticalFuel ? (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => navigation.navigate('Navigate', { openStations: true })}
            style={styles.criticalBanner}
          >
            <View style={styles.criticalLeft}>
              <AlertTriangle size={18} color={Colors.criticalRed} />
              <View>
                <Text style={styles.criticalTitle}>Critical Fuel Mode</Text>
                <Text style={styles.criticalSub}>Tap to find nearby fuel stations</Text>
              </View>
            </View>
            <Fuel size={18} color={Colors.criticalRed} />
          </TouchableOpacity>
        ) : null}

        {/* Quick Info Cards: Next Turn & Last Alert */}
        <View style={styles.pairRow}>
          <TouchableOpacity
            activeOpacity={0.82}
            onPress={() => navigation.navigate('Navigate')}
            style={styles.quickCard}
          >
            <Text style={styles.quickHeader}>Next Turn</Text>
            <View style={styles.quickBody}>
              <CornerUpRight size={20} color={Colors.primaryText} />
              <View style={styles.quickTextWrap}>
                <Text style={styles.quickValue} numberOfLines={1}>
                  {activeStep
                    ? formatTurnDistance(activeStep.distanceMeters)
                    : isSimulationMode
                    ? '300 m'
                    : 'No Route'}
                </Text>
                <Text style={styles.quickSub} numberOfLines={1}>
                  {activeStep
                    ? activeStep.instruction
                    : isSimulationMode
                    ? 'Turn Right (Sim)'
                    : 'Tap to navigate'}
                </Text>
              </View>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.82}
            onPress={() => navigation.navigate('Alerts')}
            style={styles.quickCard}
          >
            <Text style={styles.quickHeader}>Last Alert</Text>
            <View style={styles.quickBody}>
              <AlertTriangle
                size={20}
                color={
                  lastAlert?.severity === 'critical'
                    ? Colors.criticalRed
                    : lastAlert
                    ? Colors.warningYellow
                    : Colors.mutedText
                }
              />
              <View style={styles.quickTextWrap}>
                <Text style={styles.quickValue} numberOfLines={1}>
                  {lastAlert ? lastAlert.title : 'All Clear'}
                </Text>
                <Text style={styles.quickSub} numberOfLines={1}>
                  {lastAlert ? formatRelativeTime(lastAlert.timestamp) : 'No active alerts'}
                </Text>
              </View>
            </View>
          </TouchableOpacity>
        </View>

        {/* Integrated Vehicle Showcase + SOS Demo Quick Trigger */}
        <View style={styles.showcaseCard}>
          <VehicleDisplay height={110} />
          <View style={styles.showcaseFooter}>
            <TouchableOpacity
              onPress={() => setDemoModalVisible(true)}
              style={styles.demoChip}
            >
              <SlidersHorizontal size={13} color={Colors.accentOrange} />
              <Text style={styles.demoChipText}>Demo Scenarios</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() =>
                triggerSOS({ isSimulated: true, reason: 'Manual / Demo SOS Trigger' })
              }
              style={styles.sosChip}
            >
              <ShieldAlert size={13} color={Colors.criticalRed} />
              <Text style={styles.sosChipText}>Test SOS</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      <DemoScenariosModal
        visible={demoModalVisible}
        onClose={() => setDemoModalVisible(false)}
        onSelectScenario={runSimulationScenario}
        onNavigate={(screen, params) => navigation.navigate(screen, params)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: 110,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.cardSurface,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: Spacing.md,
  },
  vehicleName: {
    color: Colors.primaryText,
    fontSize: 15,
    fontWeight: '700',
  },
  sourceLabel: {
    color: Colors.secondaryText,
    fontSize: 11.5,
  },
  gaugeSection: {
    marginTop: Spacing.sm,
    marginBottom: Spacing.md,
  },
  pairRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  tempCard: {
    flex: 1,
    backgroundColor: Colors.cardSurface,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: Radii.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    alignItems: 'center',
  },
  tempValue: {
    color: Colors.primaryText,
    fontSize: 19,
    fontWeight: '700',
    marginTop: 6,
  },
  tempLabel: {
    color: Colors.secondaryText,
    fontSize: 12,
    marginTop: 2,
  },
  tempSub: {
    color: Colors.mutedText,
    fontSize: 10.5,
    marginTop: 3,
  },
  speedCard: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.cardSurface,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: Radii.md,
    paddingVertical: 12,
    marginBottom: Spacing.md,
  },
  speedValue: {
    color: Colors.primaryText,
    fontSize: 30,
    fontWeight: '800',
  },
  speedUnit: {
    color: Colors.secondaryText,
    fontSize: 13,
    fontWeight: '600',
  },
  criticalBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.criticalRedSoft,
    borderWidth: 1,
    borderColor: Colors.criticalRedBorder,
    borderRadius: Radii.pill,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 11,
    marginBottom: Spacing.md,
  },
  criticalLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  criticalTitle: {
    color: Colors.primaryText,
    fontSize: 14,
    fontWeight: '800',
  },
  criticalSub: {
    color: '#FFB4B4',
    fontSize: 11,
  },
  quickCard: {
    flex: 1,
    backgroundColor: Colors.cardSurface,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: Radii.md,
    padding: Spacing.md,
  },
  quickHeader: {
    color: Colors.secondaryText,
    fontSize: 11.5,
    fontWeight: '600',
    marginBottom: 8,
  },
  quickBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  quickTextWrap: {
    flex: 1,
  },
  quickValue: {
    color: Colors.primaryText,
    fontSize: 14,
    fontWeight: '700',
  },
  quickSub: {
    color: Colors.secondaryText,
    fontSize: 11.5,
    marginTop: 2,
  },
  showcaseCard: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.subtleBorder,
    borderRadius: Radii.lg,
    overflow: 'hidden',
    paddingBottom: Spacing.sm,
  },
  showcaseFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingTop: 4,
  },
  demoChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.accentOrangeSoft,
    borderWidth: 1,
    borderColor: Colors.accentOrangeBorder,
    borderRadius: Radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  demoChipText: {
    color: Colors.accentOrange,
    fontSize: 11.5,
    fontWeight: '700',
  },
  sosChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.criticalRedSoft,
    borderWidth: 1,
    borderColor: Colors.criticalRedBorder,
    borderRadius: Radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  sosChipText: {
    color: Colors.criticalRed,
    fontSize: 11.5,
    fontWeight: '700',
  },
});

export default HomeScreen;
