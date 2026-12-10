import React from 'react';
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
  CheckCircle2,
  ChevronLeft,
  Clock,
  MapPin,
} from 'lucide-react-native';
import Colors, { Radii, Spacing } from '../constants/Colors';
import { useCockpit } from '../context/CockpitContext';
import NavigationMap from '../components/NavigationMap';

export function AlertDetailsScreen({ route, navigation }) {
  const { alertId } = route.params || {};
  const { alerts, currentLocation, markAlertResolved } = useCockpit();

  const alert = alerts.find((a) => a.id === alertId);

  if (!alert) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <ChevronLeft size={22} color={Colors.primaryText} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Alert Details</Text>
          <View style={{ width: 36 }} />
        </View>
        <View style={styles.notFoundBox}>
          <Text style={styles.notFoundText}>Alert record not found.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const severityColor =
    alert.severity === 'critical'
      ? Colors.criticalRed
      : alert.severity === 'warning'
      ? Colors.warningYellow
      : Colors.accentOrange;

  const snap = alert.sensorSnapshot;

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ChevronLeft size={22} color={Colors.primaryText} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Alert Details</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <View style={styles.topRow}>
            <View style={[styles.badge, { backgroundColor: `${severityColor}22`, borderColor: severityColor }]}>
              <AlertTriangle size={14} color={severityColor} />
              <Text style={[styles.badgeText, { color: severityColor }]}>
                {alert.severity.toUpperCase()} • {alert.category}
              </Text>
            </View>

            {alert.isSimulated ? (
              <View style={styles.simPill}>
                <Text style={styles.simPillText}>SIMULATED</Text>
              </View>
            ) : null}
          </View>

          <Text style={styles.title}>{alert.title}</Text>
          <Text style={styles.description}>{alert.description}</Text>

          <View style={styles.metaRow}>
            <Clock size={15} color={Colors.secondaryText} />
            <Text style={styles.metaText}>
              {new Date(alert.timestamp).toLocaleString()}
            </Text>
          </View>

          <View style={styles.metaRow}>
            <MapPin size={15} color={Colors.accentOrange} />
            <Text style={styles.metaText}>{alert.location || 'Location unavailable'}</Text>
          </View>
        </View>

        {/* Map Preview */}
        <View style={styles.mapCard}>
          <NavigationMap
            currentLocation={alert.coordinates || currentLocation}
            interactive={false}
            height={175}
          />
        </View>

        {/* Sensor Snapshot */}
        {snap ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Captured Sensor Snapshot</Text>
            <View style={styles.snapGrid}>
              <View style={styles.snapItem}>
                <Text style={styles.snapLabel}>Fuel Level</Text>
                <Text style={styles.snapValue}>
                  {snap.fuelLevel !== null ? `${snap.fuelLevel}%` : 'N/A'}
                </Text>
              </View>
              <View style={styles.snapItem}>
                <Text style={styles.snapLabel}>{snap.batteryPack ? 'Battery Pack' : '12V Battery'}</Text>
                <Text style={styles.snapValue}>
                  {snap.batteryVoltage !== null ? `${snap.batteryVoltage} V` : 'N/A'}
                </Text>
              </View>
              <View style={styles.snapItem}>
                <Text style={styles.snapLabel}>Speed</Text>
                <Text style={styles.snapValue}>
                  {snap.speed !== null ? `${snap.speed} km/h` : 'N/A'}
                </Text>
              </View>
              <View style={styles.snapItem}>
                <Text style={styles.snapLabel}>Source</Text>
                <Text style={styles.snapValue}>{snap.source}</Text>
              </View>
            </View>
          </View>
        ) : null}

        {/* Mark as Resolved */}
        {alert.resolved ? (
          <View style={styles.resolvedBanner}>
            <CheckCircle2 size={18} color={Colors.successGreen} />
            <Text style={styles.resolvedText}>Marked as Resolved</Text>
          </View>
        ) : (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => markAlertResolved(alert.id)}
            style={styles.resolveBtn}
          >
            <CheckCircle2 size={18} color="#090B0F" />
            <Text style={styles.resolveBtnText}>Mark as Resolved</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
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
    fontSize: 18,
    fontWeight: '800',
  },
  scrollContent: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  notFoundBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notFoundText: {
    color: Colors.secondaryText,
    fontSize: 14,
  },
  card: {
    backgroundColor: Colors.cardSurface,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: Radii.lg,
    padding: Spacing.lg,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: Radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  simPill: {
    backgroundColor: Colors.accentOrangeSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  simPillText: {
    color: Colors.accentOrange,
    fontSize: 10,
    fontWeight: '800',
  },
  title: {
    color: Colors.primaryText,
    fontSize: 20,
    fontWeight: '800',
  },
  description: {
    color: Colors.secondaryText,
    fontSize: 14,
    lineHeight: 20,
    marginTop: Spacing.sm,
    marginBottom: Spacing.md,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  metaText: {
    color: Colors.secondaryText,
    fontSize: 12.5,
    flex: 1,
  },
  mapCard: {
    borderRadius: Radii.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  sectionTitle: {
    color: Colors.primaryText,
    fontSize: 15,
    fontWeight: '700',
    marginBottom: Spacing.md,
  },
  snapGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  snapItem: {
    width: '47%',
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: Radii.sm,
    padding: Spacing.md,
  },
  snapLabel: {
    color: Colors.secondaryText,
    fontSize: 11,
  },
  snapValue: {
    color: Colors.primaryText,
    fontSize: 15,
    fontWeight: '700',
    marginTop: 4,
  },
  resolveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.successGreen,
    height: 50,
    borderRadius: Radii.md,
    marginTop: Spacing.sm,
  },
  resolveBtnText: {
    color: '#090B0F',
    fontSize: 15.5,
    fontWeight: '800',
  },
  resolvedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.successGreenSoft,
    borderWidth: 1,
    borderColor: 'rgba(74, 222, 128, 0.35)',
    height: 48,
    borderRadius: Radii.md,
  },
  resolvedText: {
    color: Colors.successGreen,
    fontSize: 14.5,
    fontWeight: '700',
  },
});

export default AlertDetailsScreen;
