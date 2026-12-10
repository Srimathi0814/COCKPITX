import React, { useEffect } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LineChart } from 'react-native-gifted-charts';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Fuel,
  RefreshCw,
} from 'lucide-react-native';
import Colors, { Radii, Spacing } from '../constants/Colors';
import { useCockpit } from '../context/CockpitContext';
import DataSourceBadge from '../components/DataSourceBadge';
import RangeCard from '../components/RangeCard';
import BatteryCard from '../components/BatteryCard';

const CHART_WIDTH = Dimensions.get('window').width - 92;

export function EnergyScreen({ navigation }) {
  const {
    connectionStatus,
    connectedDevice,
    isSimulationMode,
    telemetry,
    derived,
    fuelHistory,
    voltageHistory,
    lastSensorUpdateAt,
    nearbyStations,
    stationsLoading,
    stationsError,
    loadNearbyFuelStations,
  } = useCockpit();

  useEffect(() => {
    if (nearbyStations.length === 0) {
      loadNearbyFuelStations();
    }
  }, [nearbyStations.length, loadNearbyFuelStations]);

  const fuelChartData = fuelHistory.map((pt) => ({
    value: Number(pt.value),
    label: pt.label,
    dataPointColor: Colors.accentOrange,
  }));

  const batteryPack = Boolean(telemetry?.batteryPack);
  const voltageChartData = voltageHistory.filter((pt) => Boolean(pt.batteryPack) === batteryPack).map((pt) => ({
    value: Number(pt.value),
    label: pt.label,
    dataPointColor: Colors.successGreen,
  }));

  const activeWarnings = [];
  if (derived.isCriticalFuel) {
    activeWarnings.push({
      id: 'crit-fuel',
      text: `Critical Fuel (${Math.round(telemetry.fuelLevel)}%) — Refuel immediately`,
      color: Colors.criticalRed,
    });
  } else if (derived.isLowFuel) {
    activeWarnings.push({
      id: 'low-fuel',
      text: `Low Fuel (${Math.round(telemetry.fuelLevel)}%)`,
      color: Colors.accentOrange,
    });
  }
  if (derived.isLowBattery) {
    activeWarnings.push({
      id: 'low-batt',
      text: `Low 12V Battery (${telemetry.batteryVoltage.toFixed(1)} V)`,
      color: Colors.warningYellow,
    });
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.navigate('Home')} style={styles.backBtn}>
            <ChevronLeft size={22} color={Colors.primaryText} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Energy</Text>
          <DataSourceBadge
            connectionStatus={connectionStatus}
            isSimulationMode={isSimulationMode}
            deviceName={connectedDevice?.name}
            lastSensorUpdateAt={lastSensorUpdateAt}
          />
        </View>

        {/* Fuel Level Trend Graph */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Fuel Level Trend</Text>
            <Text style={styles.cardSub}>
              {Number.isFinite(telemetry?.fuelLevel)
                ? `Current: ${Math.round(telemetry.fuelLevel)}%`
                : 'No reading'}
            </Text>
          </View>

          {fuelChartData.length >= 2 ? (
            <View style={styles.chartWrap}>
              <LineChart
                data={fuelChartData}
                width={CHART_WIDTH}
                height={150}
                maxValue={100}
                noOfSections={2}
                color={Colors.accentOrange}
                thickness={2.5}
                dataPointsColor={Colors.accentOrange}
                dataPointsRadius={4}
                areaChart
                startFillColor="rgba(255, 145, 77, 0.25)"
                endFillColor="rgba(255, 145, 77, 0.01)"
                startOpacity={0.6}
                endOpacity={0.05}
                rulesColor="rgba(255,255,255,0.08)"
                xAxisColor="rgba(255,255,255,0.12)"
                yAxisColor="transparent"
                yAxisTextStyle={{ color: Colors.secondaryText, fontSize: 10 }}
                xAxisLabelTextStyle={{ color: Colors.secondaryText, fontSize: 10 }}
                yAxisLabelSuffix="%"
                curved
              />
            </View>
          ) : (
            <View style={styles.emptyChart}>
              <Text style={styles.emptyChartText}>
                Waiting for fuel history points...
              </Text>
            </View>
          )}
        </View>

        {/* Avg Consumption & Range Prediction */}
        <RangeCard rangeInfo={derived.rangeInfo} fuelPercent={telemetry?.fuelLevel} />

        <View style={styles.sectionSpacer}>
          <BatteryCard
            batteryPack={batteryPack}
            voltage={telemetry?.batteryVoltage}
            condition={derived.batteryCondition}
            isLowBattery={derived.isLowBattery}
            current={telemetry?.batteryCurrent}
            temperature={telemetry?.temperature}
            supportedFields={telemetry?.supportedFields}
          />
        </View>

        {/* Historical Voltage Graph */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>{batteryPack ? 'Pack Voltage History' : '12V Voltage History'}</Text>
            <Text style={styles.cardSub}>
              {Number.isFinite(telemetry?.batteryVoltage)
                ? `${telemetry.batteryVoltage.toFixed(1)} V`
                : 'N/A'}
            </Text>
          </View>

          {voltageChartData.length >= 2 ? (
            <View style={styles.chartWrap}>
              <LineChart
                data={voltageChartData}
                width={CHART_WIDTH}
                height={120}
                maxValue={batteryPack ? 600 : 16}
                noOfSections={3}
                color={Colors.successGreen}
                thickness={2.2}
                dataPointsColor={Colors.successGreen}
                dataPointsRadius={3.5}
                areaChart
                startFillColor="rgba(74, 222, 128, 0.20)"
                endFillColor="rgba(74, 222, 128, 0.01)"
                rulesColor="rgba(255,255,255,0.08)"
                xAxisColor="rgba(255,255,255,0.12)"
                yAxisColor="transparent"
                yAxisTextStyle={{ color: Colors.secondaryText, fontSize: 10 }}
                xAxisLabelTextStyle={{ color: Colors.secondaryText, fontSize: 10 }}
                yAxisLabelSuffix="V"
                curved
              />
            </View>
          ) : (
            <View style={styles.emptyChart}>
              <Text style={styles.emptyChartText}>
                {batteryPack ? 'Waiting for pack voltage samples...' : 'Waiting for 12V voltage samples...'}
              </Text>
            </View>
          )}
        </View>

        {/* Warnings */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Warnings</Text>
          {activeWarnings.length === 0 ? (
            <Text style={styles.noWarnings}>No active fuel or battery warnings.</Text>
          ) : (
            activeWarnings.map((w) => (
              <View key={w.id} style={styles.warningRow}>
                <AlertTriangle size={16} color={w.color} />
                <Text style={[styles.warningText, { color: w.color }]}>{w.text}</Text>
              </View>
            ))
          )}
        </View>

        {/* Nearby Fuel Stations */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Nearby Fuel Stations</Text>
            <View style={styles.stationHeaderActions}>
              <TouchableOpacity onPress={loadNearbyFuelStations} style={styles.refreshBtn}>
                <RefreshCw size={14} color={Colors.secondaryText} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => navigation.navigate('Navigate', { openStations: true })}
                style={styles.viewAllBtn}
              >
                <Text style={styles.viewAllText}>View All</Text>
                <ChevronRight size={14} color={Colors.accentOrange} />
              </TouchableOpacity>
            </View>
          </View>

          {stationsLoading ? (
            <ActivityIndicator size="small" color={Colors.accentOrange} style={{ marginVertical: 12 }} />
          ) : stationsError ? (
            <Text style={styles.stationsNotice}>{stationsError}</Text>
          ) : nearbyStations.length === 0 ? (
            <Text style={styles.stationsNotice}>No fuel stations found nearby.</Text>
          ) : (
            nearbyStations.slice(0, 3).map((station) => (
              <TouchableOpacity
                key={station.id}
                onPress={() => navigation.navigate('Navigate', { openStations: true })}
                style={styles.stationRow}
              >
                <View style={styles.stationIcon}>
                  <Fuel size={16} color={Colors.accentOrange} />
                </View>
                <View style={styles.stationInfo}>
                  <Text style={styles.stationName} numberOfLines={1}>
                    {station.name}
                  </Text>
                  <Text style={styles.stationDist}>{station.distanceKm} km away</Text>
                </View>
                <ChevronRight size={17} color={Colors.secondaryText} />
              </TouchableOpacity>
            ))
          )}
        </View>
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
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: 112,
    gap: Spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.cardSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    color: Colors.primaryText,
    fontSize: 19,
    fontWeight: '800',
  },
  card: {
    backgroundColor: Colors.cardSurface,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: Radii.lg,
    padding: Spacing.lg,
  },
  sectionSpacer: {},
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  cardTitle: {
    color: Colors.primaryText,
    fontSize: 16,
    fontWeight: '700',
  },
  cardSub: {
    color: Colors.accentOrange,
    fontSize: 12.5,
    fontWeight: '700',
  },
  chartWrap: {
    overflow: 'hidden',
    alignItems: 'center',
  },
  emptyChart: {
    height: 90,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyChartText: {
    color: Colors.secondaryText,
    fontSize: 12.5,
  },
  noWarnings: {
    color: Colors.successGreen,
    fontSize: 13,
    marginTop: 8,
  },
  warningRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    backgroundColor: 'rgba(255,255,255,0.03)',
    padding: Spacing.sm,
    borderRadius: Radii.sm,
  },
  warningText: {
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  stationHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  refreshBtn: {
    padding: 4,
  },
  viewAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  viewAllText: {
    color: Colors.accentOrange,
    fontSize: 12.5,
    fontWeight: '700',
  },
  stationsNotice: {
    color: Colors.secondaryText,
    fontSize: 12.5,
  },
  stationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    borderTopWidth: 1,
    borderTopColor: Colors.subtleBorder,
  },
  stationIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: Colors.accentOrangeSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  stationInfo: {
    flex: 1,
  },
  stationName: {
    color: Colors.primaryText,
    fontSize: 14,
    fontWeight: '600',
  },
  stationDist: {
    color: Colors.secondaryText,
    fontSize: 11.5,
    marginTop: 1,
  },
});

export default EnergyScreen;
