import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { CockpitProvider } from './src/context/CockpitContext';
import AppNavigator from './src/navigation/AppNavigator';

export default function App() {
  return (
    <SafeAreaProvider>
      <CockpitProvider>
        <StatusBar style="light" backgroundColor="#090B0F" />
        <AppNavigator />
      </CockpitProvider>
    </SafeAreaProvider>
  );
}
