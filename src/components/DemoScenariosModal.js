import React from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Play, X } from 'lucide-react-native';
import Colors, { Radii, Spacing } from '../constants/Colors';
import { SimulationScenarios } from '../services/SimulationService';

export function DemoScenariosModal({ visible, onClose, onSelectScenario, onNavigate }) {
  const list = Object.values(SimulationScenarios);

  const handleTrigger = async (scenario) => {
    const outcome = await onSelectScenario(scenario.id);
    onClose?.();
    if (outcome?.action === 'SIM_JOURNEY' && onNavigate) {
      onNavigate('Navigate', {
        simJourneyDistanceKm: outcome.destinationDistanceKm,
        simJourneyLabel: outcome.sufficient
          ? 'Simulated Destination (45 km)'
          : 'Simulated Highway Destination (85 km)',
      });
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>Simulation Demo Scenarios</Text>
              <Text style={styles.subtitle}>
                Trigger Visteon Scholar demo states (strictly labeled Simulation Mode)
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={20} color={Colors.primaryText} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.list}>
            {list.map((scenario) => (
              <TouchableOpacity
                key={scenario.id}
                activeOpacity={0.82}
                style={styles.row}
                onPress={() => handleTrigger(scenario)}
              >
                <View style={styles.rowLeft}>
                  <Text style={styles.catBadge}>{scenario.category.toUpperCase()}</Text>
                  <Text style={styles.rowLabel}>{scenario.label}</Text>
                </View>
                <View style={styles.playBtn}>
                  <Play size={14} color="#090B0F" fill="#090B0F" />
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.secondaryBackground,
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    borderTopWidth: 1,
    borderColor: Colors.cardBorder,
    maxHeight: '82%',
    padding: Spacing.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.md,
  },
  title: {
    color: Colors.primaryText,
    fontSize: 18,
    fontWeight: '800',
  },
  subtitle: {
    color: Colors.secondaryText,
    fontSize: 12,
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.cardSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    paddingBottom: Spacing.xxl,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.cardSurface,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: Radii.md,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
  },
  rowLeft: {
    flex: 1,
    marginRight: Spacing.md,
  },
  catBadge: {
    color: Colors.accentOrange,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  rowLabel: {
    color: Colors.primaryText,
    fontSize: 14,
    fontWeight: '600',
    marginTop: 2,
  },
  playBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: Colors.accentOrange,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default DemoScenariosModal;
