import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient as SvgLinearGradient, Path, Stop } from 'react-native-svg';
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Fuel, Navigation2 } from 'lucide-react-native';
import Colors from '../constants/Colors';

const AnimatedPath = Animated.createAnimatedComponent(Path);

const SIZE = 250;
const STROKE_WIDTH = 18;
const RADIUS = (SIZE - STROKE_WIDTH) / 2;
const CENTER = SIZE / 2;
// 220-degree cockpit arc from 160deg to 380deg
const START_ANGLE = 160;
const SWEEP_ANGLE = 220;

function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(cx, cy, r, startAngle, endAngle) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArcFlag} 0 ${end.x} ${end.y}`;
}

export function FuelGauge({
  fuelPercent,
  fuelStatus = 'normal', // 'normal' | 'low' | 'critical' | 'unavailable'
  estimatedRangeKm = null,
  rangeMode,
  remainingLiters = null,
  tankCapacity = 50,
}) {
  const clamped = Number.isFinite(fuelPercent) ? Math.max(0, Math.min(100, fuelPercent)) : 0;
  const arcLength = (2 * Math.PI * RADIUS * SWEEP_ANGLE) / 360;

  const progress = useSharedValue(clamped / 100);

  useEffect(() => {
    progress.value = withTiming(Number.isFinite(fuelPercent) ? clamped / 100 : 0, {
      duration: 650,
      easing: Easing.out(Easing.cubic),
    });
  }, [clamped, fuelPercent, progress]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: arcLength * (1 - progress.value),
  }));

  const statusColor =
    fuelStatus === 'critical'
      ? Colors.criticalRed
      : fuelStatus === 'low'
      ? Colors.accentOrange
      : fuelStatus === 'normal'
      ? Colors.successGreen
      : Colors.mutedText;

  const statusLabel =
    fuelStatus === 'critical'
      ? 'CRITICAL FUEL'
      : fuelStatus === 'low'
      ? 'LOW FUEL'
      : fuelStatus === 'normal'
      ? 'OPTIMAL'
      : 'UNAVAILABLE';

  const trackPath = describeArc(CENTER, CENTER, RADIUS, START_ANGLE - 90, START_ANGLE - 90 + SWEEP_ANGLE);

  const gradientStops =
    fuelStatus === 'critical'
      ? [
          { offset: '0%', color: Colors.criticalRed },
          { offset: '100%', color: '#FF7A7A' },
        ]
      : fuelStatus === 'low'
      ? [
          { offset: '0%', color: Colors.accentOrange },
          { offset: '100%', color: Colors.warningYellow },
        ]
      : [
          { offset: '0%', color: Colors.successGreen },
          { offset: '55%', color: Colors.warningYellow },
          { offset: '100%', color: Colors.accentOrange },
        ];

  return (
    <View style={styles.container}>
      <View style={styles.svgContainer}>
        <Svg width={SIZE} height={SIZE * 0.78} viewBox={`0 0 ${SIZE} ${SIZE * 0.85}`}>
          <Defs>
            <SvgLinearGradient id="fuelGrad" x1="0%" y1="50%" x2="100%" y2="50%">
              {gradientStops.map((stop) => (
                <Stop key={stop.offset} offset={stop.offset} stopColor={stop.color} />
              ))}
            </SvgLinearGradient>
          </Defs>

          {/* Background track */}
          <Path
            d={trackPath}
            stroke="rgba(255,255,255,0.08)"
            strokeWidth={STROKE_WIDTH}
            strokeLinecap="round"
            fill="none"
          />

          {/* Active animated gauge */}
          {Number.isFinite(fuelPercent) ? (
            <AnimatedPath
              d={trackPath}
              stroke="url(#fuelGrad)"
              strokeWidth={STROKE_WIDTH}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={arcLength}
              animatedProps={animatedProps}
            />
          ) : null}
        </Svg>

        <View style={styles.centerContent}>
          <Fuel size={22} color={statusColor} strokeWidth={2} />
          <Text style={[styles.percentText, { color: Number.isFinite(fuelPercent) ? Colors.primaryText : Colors.mutedText }]}>
            {Number.isFinite(fuelPercent) ? `${Math.round(fuelPercent)}%` : '--%'}
          </Text>
          <Text style={styles.fuelSubLabel}>
            Fuel {remainingLiters !== null ? `• ${remainingLiters.toFixed(1)} / ${tankCapacity} L` : ''}
          </Text>

          <View style={[styles.statusChip, { backgroundColor: `${statusColor}1F`, borderColor: `${statusColor}55` }]}>
            <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
            <Text style={[styles.statusChipText, { color: statusColor }]}>{statusLabel}</Text>
          </View>
        </View>
      </View>

      <View style={styles.rangeRow}>
        <Navigation2 size={16} color={Colors.secondaryText} style={styles.rangeIcon} />
        <Text style={styles.rangeValue}>
          {estimatedRangeKm !== null ? `${estimatedRangeKm} km` : '-- km'}
        </Text>
      </View>
      <Text style={styles.rangeSubtitle}>{rangeMode === 'ev' ? 'Estimated EV Range' : 'Estimated Range'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  svgContainer: {
    width: SIZE,
    height: SIZE * 0.78,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerContent: {
    position: 'absolute',
    top: 46,
    alignItems: 'center',
  },
  percentText: {
    fontSize: 44,
    fontWeight: '800',
    letterSpacing: -1,
    marginTop: 4,
  },
  fuelSubLabel: {
    color: Colors.secondaryText,
    fontSize: 12.5,
    fontWeight: '500',
    marginTop: 2,
  },
  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
    marginTop: 8,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  statusChipText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  rangeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  rangeIcon: {
    transform: [{ rotate: '45deg' }],
    marginRight: 6,
  },
  rangeValue: {
    color: Colors.primaryText,
    fontSize: 21,
    fontWeight: '700',
  },
  rangeSubtitle: {
    color: Colors.secondaryText,
    fontSize: 12,
    marginTop: 2,
  },
});

export default FuelGauge;
