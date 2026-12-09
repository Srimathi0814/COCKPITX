import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Colors from '../constants/Colors';

export function CockpitLogo({ size = 'md', showTagline = false }) {
  const scale = size === 'lg' ? 1.15 : size === 'sm' ? 0.72 : 0.95;

  return (
    <View style={styles.container}>
      <Svg width={170 * scale} height={30 * scale} viewBox="0 0 170 30">
        {/* Sleek automotive roof silhouette arc */}
        <Path
          d="M 10 25 C 38 11, 82 5, 132 13 C 145 15, 155 19, 162 24"
          stroke={Colors.accentOrange}
          strokeWidth={3.2}
          strokeLinecap="round"
          fill="none"
        />
        <Path
          d="M 48 16 C 68 9, 98 8, 122 14"
          stroke={Colors.lightOrange}
          strokeWidth={1.6}
          strokeLinecap="round"
          fill="none"
          opacity={0.75}
        />
      </Svg>
      <View style={styles.wordmarkRow}>
        <Text style={[styles.cockpitText, { fontSize: 28 * scale }]}>COCKPIT</Text>
        <Text style={[styles.xText, { fontSize: 30 * scale }]}>X</Text>
      </View>
      {showTagline ? (
        <Text style={[styles.tagline, { fontSize: 11.5 * scale }]}>DRIVE SMARTER. STAY SAFER.</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: -4,
  },
  cockpitText: {
    color: Colors.primaryText,
    fontWeight: '800',
    fontStyle: 'italic',
    letterSpacing: 1.5,
  },
  xText: {
    color: Colors.accentOrange,
    fontWeight: '900',
    fontStyle: 'italic',
    marginLeft: 2,
  },
  tagline: {
    color: Colors.secondaryText,
    letterSpacing: 2.2,
    fontWeight: '600',
    marginTop: 4,
  },
});

export default CockpitLogo;
