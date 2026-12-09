import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, Home, Navigation, Settings, Zap } from 'lucide-react-native';
import Colors, { Radii, Shadows, Spacing } from '../constants/Colors';

const TAB_ICONS = {
  Home: Home,
  Navigate: Navigation,
  Energy: Zap,
  Alerts: Bell,
  Settings: Settings,
};

export function BottomNavigation({ state, descriptors, navigation, unreadAlertsCount = 0 }) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.outerWrap, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <View style={styles.bar}>
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const label = options.tabBarLabel ?? options.title ?? route.name;
          const isFocused = state.index === index;
          const IconComponent = TAB_ICONS[route.name] || Home;

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          return (
            <TouchableOpacity
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              onPress={onPress}
              activeOpacity={0.8}
              style={[styles.tabItem, isFocused && styles.tabItemActive]}
            >
              <View style={styles.iconWrap}>
                <IconComponent
                  size={20}
                  color={isFocused ? Colors.accentOrange : Colors.secondaryText}
                  strokeWidth={isFocused ? 2.4 : 1.9}
                />
                {route.name === 'Alerts' && unreadAlertsCount > 0 ? (
                  <View style={styles.badgeDot} />
                ) : null}
              </View>
              <Text style={[styles.label, isFocused && styles.labelActive]} numberOfLines={1}>
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: Spacing.md,
    backgroundColor: 'transparent',
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: 'rgba(21, 25, 31, 0.96)',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: Radii.xl,
    paddingVertical: 8,
    paddingHorizontal: 6,
    ...Shadows.card,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    borderRadius: Radii.lg,
  },
  tabItemActive: {
    backgroundColor: Colors.accentOrangeSoft,
  },
  iconWrap: {
    position: 'relative',
  },
  badgeDot: {
    position: 'absolute',
    top: -2,
    right: -4,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.criticalRed,
    borderWidth: 1,
    borderColor: Colors.secondaryBackground,
  },
  label: {
    color: Colors.secondaryText,
    fontSize: 10.5,
    fontWeight: '600',
    marginTop: 3,
  },
  labelActive: {
    color: Colors.accentOrange,
    fontWeight: '700',
  },
});

export default BottomNavigation;
