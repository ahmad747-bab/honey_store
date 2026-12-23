import { LinearGradient } from 'expo-linear-gradient';
import { useId } from 'react';
import { Animated, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Defs, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useColors } from '@/hooks/useColors';
import { useLoop } from '@/lib/motion';
import { useAppColorScheme } from '@/providers/AppPreferencesProvider';

const GLOW = 380;

function Glow({ color, opacity }: { color: string; opacity: number }) {
  const id = `glow${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <Svg height={GLOW} width={GLOW}>
      <Defs>
        <RadialGradient cx="50%" cy="50%" id={id} r="50%">
          <Stop offset="0" stopColor={color} stopOpacity={opacity} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={GLOW / 2} cy={GLOW / 2} fill={`url(#${id})`} r={GLOW / 2} />
    </Svg>
  );
}

/** Warm honey background: a soft gradient, the honeycomb, and two lights drifting slowly. */
export function HoneycombBackground() {
  const colors = useColors();
  const dark = useAppColorScheme() === 'dark';
  const { width, height } = useWindowDimensions();
  // Ids are unique per screen: in a browser every open screen shares one document.
  const pattern = `comb${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const drift = useLoop(11000, { yoyo: true });
  const slow = useLoop(16000, { yoyo: true });
  const move = (value: Animated.Value, from: number, to: number) =>
    value.interpolate({ inputRange: [0, 1], outputRange: [from, to] });

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip]}>
      <LinearGradient
        colors={dark ? ['#2d160b', '#22100a', '#180a05'] : ['#fff7e4', '#ffefcd', '#ffe2ad']}
        style={StyleSheet.absoluteFill}
      />
      <Animated.View
        style={[
          styles.glow,
          {
            transform: [
              { translateX: move(drift, -GLOW * 0.45, width - GLOW * 0.55) },
              { translateY: move(drift, height * 0.02, height * 0.2) },
              { scale: move(drift, 0.9, 1.2) },
            ],
          },
        ]}
      >
        <Glow color={dark ? '#b45f09' : '#ffc53d'} opacity={dark ? 0.34 : 0.5} />
      </Animated.View>
      <Animated.View
        style={[
          styles.glow,
          {
            transform: [
              { translateX: move(slow, width - GLOW * 0.5, -GLOW * 0.4) },
              { translateY: move(slow, height * 0.42, height * 0.66) },
              { scale: move(slow, 1.2, 0.95) },
            ],
          },
        ]}
      >
        <Glow color={dark ? '#86400e' : '#ffab2e'} opacity={dark ? 0.36 : 0.38} />
      </Animated.View>
      <Svg height="100%" style={StyleSheet.absoluteFill} width="100%">
        <Defs>
          <Pattern height="100" id={pattern} patternUnits="userSpaceOnUse" width="56">
            <Path
              d="M28 66L0 50L0 16L28 0L56 16L56 50L28 66L28 100M28 0L28 34L0 50L0 84L28 100L56 84L56 50L28 34"
              fill="none"
              stroke={dark ? colors.primary : '#d98a0b'}
              strokeOpacity={dark ? '0.08' : '0.13'}
              strokeWidth="1.4"
            />
          </Pattern>
        </Defs>
        <Rect fill={`url(#${pattern})`} height="100%" width="100%" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  glow: { position: 'absolute', left: 0, top: 0, width: GLOW, height: GLOW },
});
