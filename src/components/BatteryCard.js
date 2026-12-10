import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Activity, Thermometer, Zap } from 'lucide-react-native';
import Colors, { Radii, Spacing } from '../constants/Colors';

export function BatteryCard({
  voltage,
  batteryPack = false,
  condition = 'Unavailable',
  isLowBattery = false,
  current = null,
  temperature = null,
  supportedFields = {},
  compact = false,
}) {
  const hasVoltage = Number.isFinite(voltage);
  const accent = !hasVoltage
    ? Colors.mutedText
    : isLowBattery
    ? Colors.criticalRed
    : Colors.successGreen;

  if (compact) {
    return (
      <View style={styles.compactCard}>
        <Zap size={20} color={isLowBattery ? Colors.criticalRed : Colors.warningYellow} />
        <Text style={styles.compactValue}>{hasVoltage ? `${voltage.toFixed(1)} V` : '-- V'}</Text>
        <Text style={styles.compactLabel}>{batteryPack ? 'Battery Pack' : '12V Battery'}</Text>
        <Text style={[styles.compactStatus, { color: accent }]}>{condition}</Text>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>{batteryPack ? 'Vehicle Battery Pack' : '12V Vehicle Battery'}</Text>
        <View style={[styles.badge, { backgroundColor: `${accent}1F`, borderColor: `${accent}55` }]}>
          <Text style={[styles.badgeText, { color: accent }]}>{condition}</Text>
        </View>
      </View>

      <View style={styles.grid}>
        <View style={styles.metricItem}>
          <Zap size={18} color={isLowBattery ? Colors.criticalRed : Colors.successGreen} />
          <View style={styles.metricTextWrap}>
            <Text style={styles.metricValue}>{hasVoltage ? `${voltage.toFixed(1)} V` : 'N/A'}</Text>
            <Text style={styles.metricLabel}>Terminal Voltage</Text>
          </View>
        </View>

        <View style={styles.metricItem}>
          <Thermometer size={18} color={supportedFields?.temperature ? Colors.accentOrange : Colors.mutedText} />
          <View style={styles.metricTextWrap}>
            <Text style={styles.metricValue}>
              {supportedFields?.temperature && Number.isFinite(temperature) ? `${Math.round(temperature)}°C` : 'N/A'}
            </Text>
            <Text style={styles.metricLabel}>Sensor Temp</Text>
          </View>
        </View>

        <View style={styles.metricItem}>
          <Activity size={18} color={supportedFields?.batteryCurrent ? Colors.warningYellow : Colors.mutedText} />
          <View style={styles.metricTextWrap}>
            <Text style={styles.metricValue}>
              {supportedFields?.batteryCurrent && Number.isFinite(current) ? `${current.toFixed(1)} A` : 'N/A'}
            </Text>
            <Text style={styles.metricLabel}>Current Draw</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  compactCard: {
    flex: 1,
    backgroundColor: Colors.cardSurface,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: Radii.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    alignItems: 'center',
  },
  compactValue: {
    color: Colors.primaryText,
    fontSize: 19,
    fontWeight: '700',
    marginTop: 6,
  },
  compactLabel: {
    color: Colors.secondaryText,
    fontSize: 12,
    marginTop: 2,
  },
  compactStatus: {
    fontSize: 10.5,
    fontWeight: '600',
    marginTop: 3,
  },
  card: {
    backgroundColor: Colors.cardSurface,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: Radii.lg,
    padding: Spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  title: {
    color: Colors.primaryText,
    fontSize: 16,
    fontWeight: '700',
  },
  badge: {
    borderWidth: 1,
    borderRadius: Radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  grid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  metricItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: Radii.sm,
    padding: Spacing.sm,
  },
  metricTextWrap: {
    marginLeft: 8,
    flexShrink: 1,
  },
  metricValue: {
    color: Colors.primaryText,
    fontSize: 15,
    fontWeight: '700',
  },
  metricLabel: {
    color: Colors.secondaryText,
    fontSize: 10.5,
    marginTop: 1,
  },
});

export default BatteryCard;
