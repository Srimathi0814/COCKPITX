import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Gauge, Route } from 'lucide-react-native';
import Colors, { Radii, Spacing } from '../constants/Colors';
import { formatConsumption } from '../utils/rangeCalculator';

export function RangeCard({ rangeInfo, fuelPercent }) {
  const isElectric = rangeInfo?.rangeMode === 'ev';
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={styles.col}>
          <View style={styles.labelRow}>
            <Gauge size={15} color={Colors.accentOrange} />
            <Text style={styles.label}>Avg Consumption</Text>
          </View>
          <Text style={styles.value}>
            {isElectric
              ? `${rangeInfo.consumptionUsedKWhPer100Km.toFixed(1)} kWh/100 km`
              : rangeInfo?.consumptionUsedLPer100Km
              ? formatConsumption(rangeInfo.consumptionUsedLPer100Km)
              : '-- L/100 km'}
          </Text>
          <Text style={styles.sub}>
            {isElectric ? 'Demo pack estimate' : rangeInfo?.usedFallbackBaseline ? 'Baseline configured' : 'Trip average'}
          </Text>
        </View>

        <View style={styles.divider} />

        <View style={styles.col}>
          <View style={styles.labelRow}>
            <Route size={15} color={Colors.successGreen} />
            <Text style={styles.label}>{isElectric ? 'EV Range' : 'Range Prediction'}</Text>
          </View>
          <Text style={styles.value}>
            {rangeInfo?.estimatedRangeKm !== null ? `${rangeInfo.estimatedRangeKm} km` : '-- km'}
          </Text>
          <Text style={styles.sub}>
            {isElectric
              ? (rangeInfo.batteryChargePercent === null ? 'No pack reading' : `${rangeInfo.batteryChargePercent}% charge (Est.)`)
              : (Number.isFinite(fuelPercent) ? `${Math.round(fuelPercent)}% fuel (Est.)` : 'No fuel reading')}
          </Text>
        </View>
      </View>

      {rangeInfo?.formulaNote ? (
        <Text style={styles.note}>{rangeInfo.formulaNote}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.cardSurface,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: Radii.lg,
    padding: Spacing.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  col: {
    flex: 1,
  },
  divider: {
    width: 1,
    height: 52,
    backgroundColor: Colors.cardBorder,
    marginHorizontal: Spacing.md,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  label: {
    color: Colors.secondaryText,
    fontSize: 12,
    fontWeight: '600',
  },
  value: {
    color: Colors.primaryText,
    fontSize: 19,
    fontWeight: '700',
    marginTop: 6,
  },
  sub: {
    color: Colors.mutedText,
    fontSize: 11,
    marginTop: 2,
  },
  note: {
    color: Colors.secondaryText,
    fontSize: 11,
    marginTop: Spacing.md,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.subtleBorder,
  },
});

export default RangeCard;
