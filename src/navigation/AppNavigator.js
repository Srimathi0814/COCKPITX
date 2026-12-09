import React from 'react';
import { DarkTheme, NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import Colors from '../constants/Colors';
import ConnectScreen from '../screens/ConnectScreen';
import AlertDetailsScreen from '../screens/AlertDetailsScreen';
import SOSScreen from '../screens/SOSScreen';
import BottomTabNavigator from './BottomTabNavigator';

const Stack = createNativeStackNavigator();
export const navigationRef = createNavigationContainerRef();

const CockpitDarkTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: Colors.accentOrange,
    background: Colors.background,
    card: Colors.secondaryBackground,
    text: Colors.primaryText,
    border: Colors.cardBorder,
    notification: Colors.criticalRed,
  },
};

export function AppNavigator() {
  return (
    <NavigationContainer ref={navigationRef} theme={CockpitDarkTheme}>
      <Stack.Navigator
        initialRouteName="Connect"
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: Colors.background },
          animation: 'fade',
        }}
      >
        <Stack.Screen name="Connect" component={ConnectScreen} />
        <Stack.Screen name="MainTabs" component={BottomTabNavigator} />
        <Stack.Screen
          name="AlertDetails"
          component={AlertDetailsScreen}
          options={{ animation: 'slide_from_right' }}
        />
      </Stack.Navigator>

      {/* Full-Screen Emergency SOS Overlay */}
      <SOSScreen navigationRef={navigationRef} />
    </NavigationContainer>
  );
}

export default AppNavigator;
