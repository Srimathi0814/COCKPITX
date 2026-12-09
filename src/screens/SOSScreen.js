import React, { useEffect, useState } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { AlertTriangle, CheckCircle2, MapPin, Phone } from 'lucide-react-native';
import Colors, { Radii, Shadows, Spacing } from '../constants/Colors';
import { useCockpit } from '../context/CockpitContext';

export function SOSScreen({ navigationRef }) {
  const {
    sosState,
    settings,
    currentLocation,
    locationLabel,
    refreshLocation,
    cancelSOS,
    sendEmergencyHelp,
    dismissSOSOverlay,
  } = useCockpit();

  const [secondsLeft, setSecondsLeft] = useState(10);

  // Refresh GPS & drive accurate 10-second countdown from triggeredAt
  useEffect(() => {
    if (!sosState.active) return undefined;
    refreshLocation();

    if (sosState.dispatchStatus) return undefined;

    const startMs = sosState.triggeredAt ? new Date(sosState.triggeredAt).getTime() : Date.now();
    const interval = setInterval(() => {
      const elapsedSec = Math.floor((Date.now() - startMs) / 1000);
      const remaining = Math.max(0, 10 - elapsedSec);
      setSecondsLeft(remaining);
      if (remaining <= 0) {
        clearInterval(interval);
        sendEmergencyHelp();
      }
    }, 250);

    return () => clearInterval(interval);
  }, [sosState.active, sosState.triggeredAt, sosState.dispatchStatus, refreshLocation, sendEmergencyHelp]);

  if (!sosState.active) return null;

  const contacts = settings?.emergencyContacts || [];
  const primaryContactText =
    contacts.length > 0
      ? contacts.map((c) => `${c.phone}`).join(', ')
      : 'No emergency contact configured';

  const returnHome = () => {
    dismissSOSOverlay();
    if (navigationRef?.isReady?.()) {
      navigationRef.navigate('MainTabs', { screen: 'Home' });
    }
  };

  const handleCancel = async () => {
    await cancelSOS();
    if (navigationRef?.isReady?.()) {
      navigationRef.navigate('MainTabs', { screen: 'Home' });
    }
  };

  const handleSendNow = async () => {
    await sendEmergencyHelp();
  };

  return (
    <Modal visible={sosState.active} animationType="fade" statusBarTranslucent>
      <LinearGradient
        colors={['#3A0B0E', '#190709', '#090B0F']}
        style={styles.container}
      >
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.topBadgeWrap}>
            {sosState.isSimulated ? (
              <View style={styles.simPill}>
                <Text style={styles.simPillText}>SIMULATION SCENARIO • DEMO ONLY</Text>
              </View>
            ) : (
              <View style={styles.livePill}>
                <Text style={styles.livePillText}>EMERGENCY ALERT</Text>
              </View>
            )}
          </View>

          {/* Warning Icon */}
          <View style={styles.pulseOuter}>
            <View style={styles.pulseInner}>
              <AlertTriangle size={46} color={Colors.criticalRed} fill="rgba(255,77,77,0.22)" />
            </View>
          </View>

          <Text style={styles.heading}>Accident Detected!</Text>

          {!sosState.dispatchStatus ? (
            <>
              <Text style={styles.subheading}>Sending help in...</Text>
              <Text style={styles.countdownNumber}>{secondsLeft}</Text>
              <Text style={styles.countdownUnit}>seconds</Text>
            </>
          ) : (
            <View style={styles.dispatchCard}>
              <CheckCircle2 size={24} color={Colors.accentOrange} />
              <Text style={styles.dispatchTitle}>
                {sosState.dispatchStatus === 'INITIATED'
                  ? 'Emergency Workflow Initiated'
                  : 'Emergency Event Recorded'}
              </Text>
              <Text style={styles.dispatchDetail}>{sosState.dispatchDetail}</Text>
            </View>
          )}

          {/* Location & Contacts Info */}
          <View style={styles.infoBox}>
            <View style={styles.infoRow}>
              <MapPin size={18} color={Colors.accentOrange} />
              <View style={styles.infoTextWrap}>
                <Text style={styles.infoLabel}>Location:</Text>
                <Text style={styles.infoValue}>
                  {locationLabel}
                  {currentLocation
                    ? ` (${currentLocation.latitude.toFixed(4)}, ${currentLocation.longitude.toFixed(4)})`
                    : ''}
                </Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <Phone size={18} color={Colors.accentOrange} />
              <View style={styles.infoTextWrap}>
                <Text style={styles.infoLabel}>Contacts:</Text>
                <Text style={styles.infoValue}>{primaryContactText}</Text>
              </View>
            </View>
          </View>

          {/* Action Buttons */}
          <View style={styles.buttonsWrap}>
            {!sosState.dispatchStatus ? (
              <>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={handleCancel}
                  style={styles.cancelBtn}
                >
                  <Text style={styles.cancelBtnText}>{"I'm OK, cancel"}</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={handleSendNow}
                  style={styles.sendBtn}
                >
                  <Text style={styles.sendBtnText}>Send help now</Text>
                </TouchableOpacity>
              </>
            ) : (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={returnHome}
                style={styles.returnBtn}
              >
                <Text style={styles.returnBtnText}>Return to Home</Text>
              </TouchableOpacity>
            )}
          </View>
        </SafeAreaView>
      </LinearGradient>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.lg,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topBadgeWrap: {
    marginTop: Spacing.sm,
  },
  simPill: {
    backgroundColor: Colors.accentOrangeSoft,
    borderWidth: 1,
    borderColor: Colors.accentOrangeBorder,
    borderRadius: Radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 5,
  },
  simPillText: {
    color: Colors.accentOrange,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  livePill: {
    backgroundColor: Colors.criticalRedSoft,
    borderWidth: 1,
    borderColor: Colors.criticalRedBorder,
    borderRadius: Radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 5,
  },
  livePillText: {
    color: Colors.criticalRed,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  pulseOuter: {
    width: 116,
    height: 116,
    borderRadius: 58,
    backgroundColor: 'rgba(255, 77, 77, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 77, 77, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseInner: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: 'rgba(255, 77, 77, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: {
    color: Colors.criticalRed,
    fontSize: 28,
    fontWeight: '900',
    textAlign: 'center',
  },
  subheading: {
    color: Colors.primaryText,
    fontSize: 16,
    fontWeight: '500',
    marginTop: -6,
  },
  countdownNumber: {
    color: Colors.primaryText,
    fontSize: 72,
    fontWeight: '900',
    lineHeight: 78,
  },
  countdownUnit: {
    color: Colors.secondaryText,
    fontSize: 17,
    fontWeight: '600',
    marginTop: -10,
  },
  dispatchCard: {
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: Colors.accentOrangeBorder,
    borderRadius: Radii.lg,
    padding: Spacing.lg,
    alignItems: 'center',
    gap: 6,
  },
  dispatchTitle: {
    color: Colors.primaryText,
    fontSize: 16,
    fontWeight: '800',
  },
  dispatchDetail: {
    color: Colors.secondaryText,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  infoBox: {
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: Radii.lg,
    padding: Spacing.lg,
    gap: 12,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  infoTextWrap: {
    flex: 1,
  },
  infoLabel: {
    color: Colors.secondaryText,
    fontSize: 12,
    fontWeight: '600',
  },
  infoValue: {
    color: Colors.primaryText,
    fontSize: 14,
    fontWeight: '700',
    marginTop: 2,
  },
  buttonsWrap: {
    width: '100%',
    gap: 12,
    marginBottom: Spacing.sm,
  },
  cancelBtn: {
    width: '100%',
    height: 54,
    borderRadius: Radii.pill,
    backgroundColor: Colors.successGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    color: '#090B0F',
    fontSize: 17,
    fontWeight: '800',
  },
  sendBtn: {
    width: '100%',
    height: 54,
    borderRadius: Radii.pill,
    backgroundColor: Colors.criticalRed,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.redGlow,
  },
  sendBtnText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },
  returnBtn: {
    width: '100%',
    height: 52,
    borderRadius: Radii.pill,
    backgroundColor: Colors.accentOrange,
    alignItems: 'center',
    justifyContent: 'center',
  },
  returnBtnText: {
    color: '#090B0F',
    fontSize: 16,
    fontWeight: '800',
  },
});

export default SOSScreen;
