import React, { useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Bell,
  Bluetooth,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Pencil,
  Plus,
  SlidersHorizontal,
  Trash2,
  User,
  Volume2,
  X,
} from 'lucide-react-native';
import Colors, { Radii, Spacing } from '../constants/Colors';
import { FuelTypes } from '../constants/Thresholds';
import { useCockpit } from '../context/CockpitContext';
import DemoScenariosModal from '../components/DemoScenariosModal';

export function SettingsScreen({ navigation }) {
  const {
    settings,
    updateSettings,
    pairedDevice,
    connectedDevice,
    connectionStatus,
    forgetPairedDevice,
    isSimulationMode,
    enableSimulationMode,
    disableSimulationMode,
    runSimulationScenario,
  } = useCockpit();

  // Contact Modal State
  const [contactModal, setContactModal] = useState(false);
  const [editingContactId, setEditingContactId] = useState(null);
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');

  // Profile/Threshold Edit Modal State
  const [editFieldModal, setEditFieldModal] = useState(null); // { title, field, value, unit }
  const [fieldDraft, setFieldDraft] = useState('');
  const [validationError, setValidationError] = useState(null);

  // Demo Scenarios Modal
  const [demoModalVisible, setDemoModalVisible] = useState(false);

  const openAddContact = () => {
    setEditingContactId(null);
    setContactName('');
    setContactPhone('');
    setContactModal(true);
  };

  const openEditContact = (contact) => {
    setEditingContactId(contact.id);
    setContactName(contact.name);
    setContactPhone(contact.phone);
    setContactModal(true);
  };

  const saveContact = async () => {
    const cleanPhone = contactPhone.trim();
    const cleanName = contactName.trim() || 'Emergency Contact';
    if (cleanPhone.length < 6) {
      Alert.alert('Invalid Phone Number', 'Please enter a valid contact phone number.');
      return;
    }

    const existing = settings.emergencyContacts || [];
    const nextContacts = editingContactId
      ? existing.map((c) =>
          c.id === editingContactId ? { ...c, name: cleanName, phone: cleanPhone } : c
        )
      : [...existing, { id: `contact-${Date.now()}`, name: cleanName, phone: cleanPhone }];

    await updateSettings({ ...settings, emergencyContacts: nextContacts });
    setContactModal(false);
  };

  const deleteContact = (contactId) => {
    const nextContacts = (settings.emergencyContacts || []).filter((c) => c.id !== contactId);
    updateSettings({ ...settings, emergencyContacts: nextContacts });
  };

  const openFieldEditor = (title, group, key, currentValue, keyboardType = 'numeric') => {
    setValidationError(null);
    setFieldDraft(String(currentValue));
    setEditFieldModal({ title, group, key, keyboardType });
  };

  const saveFieldEditor = async () => {
    if (!editFieldModal) return;
    const { group, key, keyboardType } = editFieldModal;
    const val = keyboardType === 'numeric' ? Number(fieldDraft) : fieldDraft.trim();

    if (keyboardType !== 'numeric' && !val) {
      setValidationError('Value cannot be empty.');
      return;
    }

    const updated = {
      ...settings,
      [group]: {
        ...settings[group],
        [key]: val,
      },
    };

    const res = await updateSettings(updated);
    if (!res.ok) {
      setValidationError(res.errors[0] || 'Invalid setting value.');
      return;
    }
    setEditFieldModal(null);
  };

  const cycleFuelType = async () => {
    const idx = FuelTypes.indexOf(settings.vehicleProfile.fuelType);
    const nextType = FuelTypes[(idx + 1) % FuelTypes.length];
    await updateSettings({
      ...settings,
      vehicleProfile: { ...settings.vehicleProfile, fuelType: nextType },
    });
  };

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
          <Text style={styles.headerTitle}>Settings</Text>
          <View style={{ width: 36 }} />
        </View>

        {/* Emergency Contacts */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Emergency Contacts</Text>
          <TouchableOpacity onPress={openAddContact} style={styles.addBtn}>
            <Plus size={14} color="#090B0F" />
            <Text style={styles.addBtnText}>Add</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          {(settings.emergencyContacts || []).length === 0 ? (
            <Text style={styles.emptyContact}>
              No emergency contacts saved. Add one for SOS alerts.
            </Text>
          ) : (
            settings.emergencyContacts.map((contact, idx) => (
              <View
                key={contact.id}
                style={[styles.contactRow, idx > 0 && styles.rowBorder]}
              >
                <View style={styles.contactLeft}>
                  <View style={styles.avatar}>
                    <User size={16} color={Colors.primaryText} />
                  </View>
                  <View>
                    <Text style={styles.contactPhone}>{contact.phone}</Text>
                    <Text style={styles.contactName}>{contact.name}</Text>
                  </View>
                </View>
                <View style={styles.contactActions}>
                  <TouchableOpacity onPress={() => openEditContact(contact)} style={styles.iconAction}>
                    <Pencil size={15} color={Colors.secondaryText} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => deleteContact(contact.id)} style={styles.iconAction}>
                    <Trash2 size={15} color={Colors.criticalRed} />
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </View>

        {/* Vehicle Profile */}
        <Text style={styles.sectionTitle}>Vehicle Profile</Text>
        <View style={styles.card}>
          <TouchableOpacity
            onPress={() =>
              openFieldEditor(
                'Tank Capacity (Liters)',
                'vehicleProfile',
                'tankCapacity',
                settings.vehicleProfile.tankCapacity
              )
            }
            style={styles.settingRow}
          >
            <Text style={styles.settingLabel}>Tank Capacity</Text>
            <View style={styles.settingRight}>
              <Text style={styles.settingValue}>{settings.vehicleProfile.tankCapacity} L</Text>
              <ChevronRight size={16} color={Colors.secondaryText} />
            </View>
          </TouchableOpacity>

          <TouchableOpacity onPress={cycleFuelType} style={[styles.settingRow, styles.rowBorder]}>
            <Text style={styles.settingLabel}>Fuel Type</Text>
            <View style={styles.settingRight}>
              <Text style={styles.settingValue}>{settings.vehicleProfile.fuelType}</Text>
              <Pencil size={14} color={Colors.secondaryText} />
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() =>
              openFieldEditor(
                'Vehicle Name',
                'vehicleProfile',
                'vehicleName',
                settings.vehicleProfile.vehicleName,
                'default'
              )
            }
            style={[styles.settingRow, styles.rowBorder]}
          >
            <Text style={styles.settingLabel}>Vehicle Name</Text>
            <View style={styles.settingRight}>
              <Text style={styles.settingValue}>{settings.vehicleProfile.vehicleName}</Text>
              <Pencil size={14} color={Colors.secondaryText} />
            </View>
          </TouchableOpacity>
        </View>

        {/* Alert Thresholds */}
        <Text style={styles.sectionTitle}>Alert Thresholds</Text>
        <View style={styles.card}>
          <TouchableOpacity
            onPress={() =>
              openFieldEditor(
                'Low Fuel Percentage (%)',
                'thresholds',
                'lowFuelPercent',
                settings.thresholds.lowFuelPercent
              )
            }
            style={styles.settingRow}
          >
            <Text style={styles.settingLabel}>Low Fuel %</Text>
            <View style={styles.settingRight}>
              <Text style={styles.settingValue}>{settings.thresholds.lowFuelPercent}%</Text>
              <ChevronRight size={16} color={Colors.secondaryText} />
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() =>
              openFieldEditor(
                'Critical Fuel Percentage (%)',
                'thresholds',
                'criticalFuelPercent',
                settings.thresholds.criticalFuelPercent
              )
            }
            style={[styles.settingRow, styles.rowBorder]}
          >
            <Text style={styles.settingLabel}>Critical Fuel %</Text>
            <View style={styles.settingRight}>
              <Text style={styles.settingValue}>{settings.thresholds.criticalFuelPercent}%</Text>
              <ChevronRight size={16} color={Colors.secondaryText} />
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() =>
              openFieldEditor(
                'Low 12V Battery Voltage (V)',
                'thresholds',
                'lowBatteryVoltage',
                settings.thresholds.lowBatteryVoltage
              )
            }
            style={[styles.settingRow, styles.rowBorder]}
          >
            <Text style={styles.settingLabel}>Low Battery V</Text>
            <View style={styles.settingRight}>
              <Text style={styles.settingValue}>{settings.thresholds.lowBatteryVoltage} V</Text>
              <ChevronRight size={16} color={Colors.secondaryText} />
            </View>
          </TouchableOpacity>
        </View>

        {/* Toggles */}
        <View style={styles.card}>
          <View style={styles.settingRow}>
            <View style={styles.toggleLeft}>
              <Volume2 size={17} color={Colors.secondaryText} />
              <Text style={styles.settingLabel}>Sound Alerts</Text>
            </View>
            <Switch
              value={settings.soundAlerts}
              onValueChange={(val) => updateSettings({ ...settings, soundAlerts: val })}
              trackColor={{ false: 'rgba(255,255,255,0.16)', true: Colors.accentOrange }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={[styles.settingRow, styles.rowBorder]}>
            <View style={styles.toggleLeft}>
              <Bell size={17} color={Colors.secondaryText} />
              <Text style={styles.settingLabel}>Notifications</Text>
            </View>
            <Switch
              value={settings.notificationsEnabled}
              onValueChange={(val) => updateSettings({ ...settings, notificationsEnabled: val })}
              trackColor={{ false: 'rgba(255,255,255,0.16)', true: Colors.accentOrange }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        {/* Paired Device */}
        <Text style={styles.sectionTitle}>Paired Device</Text>
        <View style={styles.card}>
          <View style={styles.pairedRow}>
            <View style={styles.pairedInfo}>
              <Bluetooth size={18} color={connectedDevice ? Colors.successGreen : Colors.accentOrange} />
              <View>
                <Text style={styles.pairedName}>
                  {connectedDevice?.name || pairedDevice?.name || 'No ESP32 Paired'}
                </Text>
                <Text style={styles.pairedStatus}>Status: {connectionStatus}</Text>
              </View>
            </View>

            {pairedDevice || connectedDevice ? (
              <TouchableOpacity onPress={forgetPairedDevice} style={styles.forgetBtn}>
                <Text style={styles.forgetText}>Forget</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                onPress={() => navigation.navigate('Connect')}
                style={styles.forgetBtn}
              >
                <Text style={styles.forgetText}>Connect</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Simulation & Demo Controls */}
        <Text style={styles.sectionTitle}>Simulation & Demo Mode</Text>
        <View style={styles.card}>
          <View style={styles.settingRow}>
            <View style={styles.toggleLeft}>
              <Cpu size={17} color={Colors.accentOrange} />
              <Text style={styles.settingLabel}>Simulation Mode</Text>
            </View>
            <Switch
              value={isSimulationMode}
              onValueChange={(val) =>
                val ? enableSimulationMode() : disableSimulationMode()
              }
              trackColor={{ false: 'rgba(255,255,255,0.16)', true: Colors.accentOrange }}
              thumbColor="#FFFFFF"
            />
          </View>

          <TouchableOpacity
            onPress={() => setDemoModalVisible(true)}
            style={[styles.settingRow, styles.rowBorder]}
          >
            <View style={styles.toggleLeft}>
              <SlidersHorizontal size={17} color={Colors.accentOrange} />
              <Text style={styles.settingLabel}>Launch 13 Demo Scenarios</Text>
            </View>
            <ChevronRight size={16} color={Colors.accentOrange} />
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Contact Add/Edit Modal */}
      <Modal visible={contactModal} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingContactId ? 'Edit Emergency Contact' : 'Add Emergency Contact'}
              </Text>
              <TouchableOpacity onPress={() => setContactModal(false)}>
                <X size={20} color={Colors.primaryText} />
              </TouchableOpacity>
            </View>
            <TextInput
              value={contactName}
              onChangeText={setContactName}
              placeholder="Contact Name"
              placeholderTextColor={Colors.secondaryText}
              style={styles.input}
            />
            <TextInput
              value={contactPhone}
              onChangeText={setContactPhone}
              placeholder="Phone Number (e.g. +91 9876543210)"
              placeholderTextColor={Colors.secondaryText}
              keyboardType="phone-pad"
              style={styles.input}
            />
            <TouchableOpacity onPress={saveContact} style={styles.modalSaveBtn}>
              <Text style={styles.modalSaveText}>Save Contact</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Profile / Threshold Edit Modal */}
      <Modal visible={Boolean(editFieldModal)} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editFieldModal?.title}</Text>
              <TouchableOpacity onPress={() => setEditFieldModal(null)}>
                <X size={20} color={Colors.primaryText} />
              </TouchableOpacity>
            </View>
            <TextInput
              value={fieldDraft}
              onChangeText={setFieldDraft}
              keyboardType={editFieldModal?.keyboardType || 'numeric'}
              style={styles.input}
              autoFocus
            />
            {validationError ? (
              <Text style={styles.validationError}>{validationError}</Text>
            ) : null}
            <TouchableOpacity onPress={saveFieldEditor} style={styles.modalSaveBtn}>
              <Text style={styles.modalSaveText}>Apply</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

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
    paddingBottom: 112,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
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
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.xs,
    marginTop: Spacing.sm,
  },
  sectionTitle: {
    color: Colors.secondaryText,
    fontSize: 13,
    fontWeight: '700',
    marginTop: Spacing.md,
    marginBottom: Spacing.xs,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.accentOrange,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.pill,
  },
  addBtnText: {
    color: '#090B0F',
    fontSize: 12,
    fontWeight: '800',
  },
  card: {
    backgroundColor: Colors.cardSurface,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: Radii.lg,
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.sm,
  },
  emptyContact: {
    color: Colors.secondaryText,
    fontSize: 12.5,
    paddingVertical: Spacing.md,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  rowBorder: {
    borderTopWidth: 1,
    borderTopColor: Colors.subtleBorder,
  },
  contactLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  contactPhone: {
    color: Colors.primaryText,
    fontSize: 14,
    fontWeight: '700',
  },
  contactName: {
    color: Colors.secondaryText,
    fontSize: 11.5,
  },
  contactActions: {
    flexDirection: 'row',
    gap: 10,
  },
  iconAction: {
    padding: 6,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
  },
  settingLabel: {
    color: Colors.primaryText,
    fontSize: 14.5,
    fontWeight: '600',
  },
  settingRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  settingValue: {
    color: Colors.secondaryText,
    fontSize: 14,
  },
  toggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  pairedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
  },
  pairedInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  pairedName: {
    color: Colors.primaryText,
    fontSize: 14.5,
    fontWeight: '700',
  },
  pairedStatus: {
    color: Colors.secondaryText,
    fontSize: 11.5,
    marginTop: 2,
  },
  forgetBtn: {
    backgroundColor: Colors.accentOrangeSoft,
    borderWidth: 1,
    borderColor: Colors.accentOrangeBorder,
    borderRadius: Radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  forgetText: {
    color: Colors.accentOrange,
    fontSize: 12.5,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
  },
  modalCard: {
    backgroundColor: Colors.secondaryBackground,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: Radii.lg,
    padding: Spacing.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  modalTitle: {
    color: Colors.primaryText,
    fontSize: 16,
    fontWeight: '700',
  },
  input: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: Radii.md,
    color: Colors.primaryText,
    paddingHorizontal: Spacing.md,
    height: 46,
    marginBottom: Spacing.md,
    fontSize: 14.5,
  },
  validationError: {
    color: Colors.criticalRed,
    fontSize: 12.5,
    marginBottom: Spacing.sm,
  },
  modalSaveBtn: {
    backgroundColor: Colors.accentOrange,
    height: 46,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSaveText: {
    color: '#090B0F',
    fontSize: 15,
    fontWeight: '800',
  },
});

export default SettingsScreen;
