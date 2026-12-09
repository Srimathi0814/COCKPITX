import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Colors from '../constants/Colors';

const vehicleImage = require('../../assets/images/vehicle.jpg');

export function VehicleDisplay({ height = 148, style }) {
  return (
    <View style={[styles.wrapper, { height }, style]}>
      <Image source={vehicleImage} style={styles.image} resizeMode="contain" />
      {/* Top & bottom edge fade so image blends seamlessly into #090B0F */}
      <LinearGradient
        colors={['#090B0F', 'rgba(9,11,15,0)', 'rgba(9,11,15,0)', '#090B0F']}
        locations={[0, 0.22, 0.72, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <LinearGradient
        colors={['#090B0F', 'rgba(9,11,15,0)', 'rgba(9,11,15,0)', '#090B0F']}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        locations={[0, 0.14, 0.86, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <View style={styles.ambientGlow} pointerEvents="none" />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    backgroundColor: Colors.background,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    width: '104%',
    height: '108%',
  },
  ambientGlow: {
    position: 'absolute',
    bottom: 8,
    width: '62%',
    height: 14,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 145, 77, 0.10)',
  },
});

export default VehicleDisplay;
