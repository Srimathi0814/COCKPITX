import React, { useMemo, useState } from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BellOff, ChevronLeft, ShieldAlert } from 'lucide-react-native';
import Colors, { Radii, Spacing } from '../constants/Colors';
import { useCockpit } from '../context/CockpitContext';
import { AlertCategories } from '../utils/alertManager';
import AlertCard from '../components/AlertCard';
import NavigationMap from '../components/NavigationMap';

const FILTER_TABS = [
  { key: 'ALL', label: 'All' },
  { key: AlertCategories.FUEL_THEFT, label: 'Fuel Theft' },
  { key: AlertCategories.ACCIDENT, label: 'Accident' },
  { key: AlertCategories.BATTERY, label: 'Battery' },
];

export function AlertsScreen({ navigation }) {
  const { alerts, currentLocation, markAlertRead } = useCockpit();
  const [selectedFilter, setSelectedFilter] = useState('ALL');

  const filteredAlerts = useMemo(() => {
    if (selectedFilter === 'ALL') return alerts;
    return alerts.filter((a) => a.category === selectedFilter);
  }, [alerts, selectedFilter]);

  const handleOpenAlert = (alert) => {
    markAlertRead(alert.id);
    navigation.navigate('AlertDetails', { alertId: alert.id });
  };

  const previewAlert = filteredAlerts[0] || null;
  const previewCoord = previewAlert?.coordinates || currentLocation;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.navigate('Home')} style={styles.backBtn}>
          <ChevronLeft size={22} color={Colors.primaryText} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Alerts</Text>
        <View style={styles.countPill}>
          <Text style={styles.countText}>{filteredAlerts.length}</Text>
        </View>
      </View>

      {/* Filter Pills */}
      <View style={styles.filterRow}>
        {FILTER_TABS.map((tab) => {
          const active = selectedFilter === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              activeOpacity={0.82}
              onPress={() => setSelectedFilter(tab.key)}
              style={[styles.filterPill, active && styles.filterPillActive]}
            >
              <Text style={[styles.filterText, active && styles.filterTextActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {selectedFilter === AlertCategories.FUEL_THEFT ? (
        <View style={styles.demoInfoBanner}>
          <ShieldAlert size={15} color={Colors.accentOrange} />
          <Text style={styles.demoInfoText}>
            Fuel theft detection is currently a demonstration feature until ESP32 tamper/level delta firmware is connected.
          </Text>
        </View>
      ) : null}

      <FlatList
        data={filteredAlerts}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => <AlertCard alert={item} onPress={handleOpenAlert} />}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <BellOff size={30} color={Colors.mutedText} />
            <Text style={styles.emptyTitle}>No Alerts Recorded</Text>
            <Text style={styles.emptySub}>
              Vehicle warnings, security alerts, and BLE events will appear here automatically.
            </Text>
          </View>
        }
        ListFooterComponent={
          filteredAlerts.length > 0 ? (
            <View style={styles.previewSection}>
              <Text style={styles.previewHint}>Tap an alert to view details</Text>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => previewAlert && handleOpenAlert(previewAlert)}
                style={styles.mapPreviewWrap}
              >
                <NavigationMap
                  currentLocation={previewCoord}
                  interactive={false}
                  height={130}
                />
              </TouchableOpacity>
            </View>
          ) : null
        }
      />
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
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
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
  countPill: {
    minWidth: 36,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.cardSurface,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  countText: {
    color: Colors.accentOrange,
    fontSize: 12.5,
    fontWeight: '700',
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.lg,
    gap: 8,
    marginBottom: Spacing.md,
  },
  filterPill: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    backgroundColor: Colors.cardSurface,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  filterPillActive: {
    backgroundColor: Colors.accentOrange,
    borderColor: Colors.accentOrange,
  },
  filterText: {
    color: Colors.secondaryText,
    fontSize: 12.5,
    fontWeight: '700',
  },
  filterTextActive: {
    color: '#090B0F',
  },
  demoInfoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
    backgroundColor: Colors.accentOrangeSoft,
    borderWidth: 1,
    borderColor: Colors.accentOrangeBorder,
    borderRadius: Radii.md,
    padding: Spacing.md,
  },
  demoInfoText: {
    color: Colors.lightOrange,
    fontSize: 12,
    flex: 1,
    lineHeight: 17,
  },
  listContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: 112,
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.cardSurface,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: Radii.lg,
    padding: Spacing.xxxl,
    marginTop: Spacing.lg,
  },
  emptyTitle: {
    color: Colors.primaryText,
    fontSize: 16,
    fontWeight: '700',
    marginTop: Spacing.md,
  },
  emptySub: {
    color: Colors.secondaryText,
    fontSize: 12.5,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
  previewSection: {
    marginTop: Spacing.md,
  },
  previewHint: {
    color: Colors.secondaryText,
    fontSize: 12.5,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  mapPreviewWrap: {
    borderRadius: Radii.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
});

export default AlertsScreen;
