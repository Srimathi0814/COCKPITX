import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useCockpit } from '../context/CockpitContext';
import HomeScreen from '../screens/HomeScreen';
import NavigateScreen from '../screens/NavigateScreen';
import EnergyScreen from '../screens/EnergyScreen';
import AlertsScreen from '../screens/AlertsScreen';
import SettingsScreen from '../screens/SettingsScreen';
import BottomNavigation from '../components/BottomNavigation';

const Tab = createBottomTabNavigator();

export function BottomTabNavigator() {
  const { alerts } = useCockpit();
  const unreadAlertsCount = alerts.filter((a) => !a.read).length;

  return (
    <Tab.Navigator
      initialRouteName="Home"
      backBehavior="initialRoute"
      screenOptions={{
        headerShown: false,
      }}
      tabBar={(props) => (
        <BottomNavigation {...props} unreadAlertsCount={unreadAlertsCount} />
      )}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Navigate" component={NavigateScreen} />
      <Tab.Screen name="Energy" component={EnergyScreen} />
      <Tab.Screen name="Alerts" component={AlertsScreen} />
      <Tab.Screen name="Settings" component={SettingsScreen} />
    </Tab.Navigator>
  );
}

export default BottomTabNavigator;
