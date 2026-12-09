import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  AlertTriangle,
  BatteryWarning,
  Bluetooth,
  CheckCircle2,
  ChevronRight,
  Fuel,
  ShieldAlert,
} from 'lucide-react-native';
import Colors, { Radii, Spacing } from '../constants/Colors';
import { AlertCategories, AlertSeverities, formatRelativeTime } from '../utils/alertManager';

function getAlertVisuals(alert) {
  switch (alert.category) {
    case AlertCategories.ACCIDENT:
    case AlertCategories.EMERGENCY:
      return { Icon: AlertTriangle, color: Colors.criticalRed };
    case AlertCategories.FUEL_THEFT:
      return { Icon: ShieldAlert, color: Colors.criticalRed };
    case AlertCategories.FUEL:
      return {
        Icon: Fuel,
        color: alert.severity === AlertSeverities.CRITICAL ? Colors.criticalRed : Colors.accentOrange,
      };
    case AlertCategories.BATTERY:
      return { Icon: BatteryWarning, color: Colors.warningYellow };
    case AlertCategories.BLE:
      return { Icon: Bluetooth, color: Colors.lightOrange };
    default:
      return { Icon: AlertTriangle, color: Colors.accentOrange };
  }
}

export function AlertCard({ alert, onPress }) {
  if (!alert) return null;
  const { Icon, color } = getAlertVisuals(alert);

  return (
    <TouchableOpacity
      activeOpacity={0.82}
      onPress={() => onPress?.(alert)}
      style={[
        styles.card,
        alert.severity === AlertSeverities.CRITICAL && !alert.resolved && styles.criticalBorder,
      ]}
    >
      <View style={[styles.iconWrap, { backgroundColor: `${color}1F`, borderColor: `${color}44` }]}>
        <Icon size={20} color={color} />
      </View>

      <View style={styles.content}>
        <View style={styles.titleRow}>
          <Text style={styles.title} numberOfLines={1}>
            {alert.title}
          </Text>
          {alert.isDemoFeature ? (
            <View style={styles.demoTag}>
              <Text style={styles.demoTagText}>DEMO</Text>
            </View>
          ) : null}
          {alert.resolved ? (
            <View style={styles.resolvedTag}>
              <CheckCircle2 size={11} color={Colors.successGreen} />
              <Text style={styles.resolvedText}>Resolved</Text>
            </View>
          ) : null}
        </View>

        <Text style={styles.description} numberOfLines={2}>
          {alert.description}
        </Text>

        <View style={styles.metaRow}>
          <Text style={styles.metaText}>{formatRelativeTime(alert.timestamp)}</Text>
          <Text style={styles.metaDot}>•</Text>
          <Text style={styles.metaText} numberOfLines={1}>
            {alert.location || 'Location unavailable'}
          </Text>
        </View>
      </View>

      <ChevronRight size={18} color={Colors.secondaryText} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.cardSurface,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: Radii.md,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
  },
  criticalBorder: {
    borderColor: Colors.criticalRedBorder,
    backgroundColor: 'rgba(255, 77, 77, 0.08)',
  },
  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  content: {
    flex: 1,
    marginRight: Spacing.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    color: Colors.primaryText,
    fontSize: 15,
    fontWeight: '700',
    flexShrink: 1,
  },
  demoTag: {
    backgroundColor: Colors.accentOrangeSoft,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  demoTagText: {
    color: Colors.accentOrange,
    fontSize: 9,
    fontWeight: '800',
  },
  resolvedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: Colors.successGreenSoft,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  resolvedText: {
    color: Colors.successGreen,
    fontSize: 10,
    fontWeight: '700',
  },
  description: {
    color: Colors.secondaryText,
    fontSize: 12.5,
    marginTop: 2,
    lineHeight: 17,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 5,
  },
  metaText: {
    color: Colors.mutedText,
    fontSize: 11,
    flexShrink: 1,
  },
  metaDot: {
    color: Colors.mutedText,
    fontSize: 11,
    marginHorizontal: 5,
  },
});

export default AlertCard;
