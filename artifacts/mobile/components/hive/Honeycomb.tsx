import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useId, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { useColors } from '@/hooks/useColors';
import { hexagonPath } from '@/lib/hexagon';
import { nativeDriver, useLoop, useReducedMotion } from '@/lib/motion';
import { useAppColorScheme } from '@/providers/AppPreferencesProvider';

type Look = 'full' | 'next' | 'empty' | 'crown' | 'crownReady';

const FILLS: Record<Look, [string, string]> = {
  full: ['#ffd968', '#ee920c'],
  next: ['#ffefcc', '#ffe0a0'],
  empty: ['#fff8ec', '#fdeccb'],
  crown: ['#6e350f', '#2b1405'],
  crownReady: ['#fff0b8', '#f2a516'],
};
const DARK_FILLS: Record<Look, [string, string]> = {
  ...FILLS,
  next: ['#6b3a18', '#4a2611'],
  empty: ['#3d1f0e', '#2f170a'],
};

function Cell({ radius, look }: { radius: number; look: Look }) {
  const dark = useAppColorScheme() === 'dark';
  // Ids are unique: in a browser every open screen shares one document.
  const id = `cell${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const [from, to] = (dark ? DARK_FILLS : FILLS)[look];
  const shiny = look === 'full' || look === 'crownReady';
  return (
    <Svg height={radius * 2} width={radius * 2}>
      <Defs>
        <LinearGradient id={id} x1="0" x2="0.4" y1="0" y2="1">
          <Stop offset="0" stopColor={from} />
          <Stop offset="1" stopColor={to} />
        </LinearGradient>
      </Defs>
      <Path
        d={hexagonPath(radius, radius, radius * 0.95)}
        fill={`url(#${id})`}
        stroke={look === 'next' || look === 'empty' ? '#e2a63b' : '#ffe9a8'}
        strokeDasharray={look === 'empty' ? [5, 5] : undefined}
        strokeOpacity={look === 'crown' ? 0.5 : 0.85}
        strokeWidth={1.5}
      />
      {shiny ? (
        <Path
          d={`M${radius * 0.5} ${radius * 0.6}L${radius * 0.96} ${radius * 0.33}`}
          stroke="#ffffff"
          strokeLinecap="round"
          strokeOpacity={0.65}
          strokeWidth={Math.max(2, radius * 0.09)}
        />
      ) : null}
    </Svg>
  );
}

/**
 * Cells around a crown. Full ones hold honey (one for each delivered order), the next one
 * breathes, and the crown lights up when the comb is complete.
 */
export function Honeycomb({
  width,
  cells,
  filled,
  percent,
  labels = [],
}: {
  width: number;
  cells: number;
  filled: number;
  percent: number;
  /** Written inside the full cells, e.g. the order number. */
  labels?: string[];
}) {
  const colors = useColors();
  const reduced = useReducedMotion();
  const [pop] = useState(() => new Animated.Value(0));
  const breathe = useLoop(1200, { yoyo: true });
  const complete = filled >= cells;
  // Six cells touch the crown exactly; more of them need a wider ring.
  const spread = Math.max(1, cells / 6);
  const radius = width / (Math.sqrt(3) * (2 * spread + 1));
  const ring = Math.sqrt(3) * radius * spread;
  const height = cells === 6 ? radius * 5 : (ring + radius) * 2;

  useEffect(() => {
    if (reduced) {
      pop.setValue(1);
      return;
    }
    pop.setValue(0);
    const animation = Animated.timing(pop, { toValue: 1, duration: 500 + filled * 130, useNativeDriver: nativeDriver });
    animation.start();
    return () => animation.stop();
  }, [filled, pop, reduced]);

  const place = (x: number, y: number) => ({
    left: width / 2 + x - radius,
    top: height / 2 + y - radius,
    width: radius * 2,
    height: radius * 2,
  });
  const breath = (from: number, to: number) => ({
    transform: [{ scale: breathe.interpolate({ inputRange: [0, 1], outputRange: [from, to] }) }],
  });

  return (
    <View
      accessibilityLabel={`${filled} / ${cells}`}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: cells, now: filled }}
      accessible
      style={{ width, height }}
    >
      {Array.from({ length: cells }, (_, i) => {
        const angle = (Math.PI * 2 * i) / cells - Math.PI / 3;
        const look: Look = i < filled ? 'full' : i === filled ? 'next' : 'empty';
        const start = (i * 0.75) / cells;
        const popIn = {
          transform: [
            {
              scale: pop.interpolate({
                inputRange: [start, start + 0.18, start + 0.25],
                outputRange: [0.2, 1.12, 1],
                extrapolate: 'clamp',
              }),
            },
          ],
        };
        return (
          <Animated.View
            key={i}
            style={[
              styles.cell,
              place(ring * Math.cos(angle), ring * Math.sin(angle)),
              look === 'full' ? popIn : look === 'next' ? breath(0.94, 1.05) : null,
            ]}
          >
            <Cell look={look} radius={radius} />
            <View style={styles.inside}>
              {look === 'full' && labels[i] ? (
                <Text style={[styles.label, { fontSize: radius * 0.34, lineHeight: radius * 0.52 }]}>{labels[i]}</Text>
              ) : look === 'full' ? (
                <MaterialCommunityIcons color="#6e350f" name="check-bold" size={radius * 0.55} />
              ) : look === 'next' ? (
                <MaterialCommunityIcons color={colors.link} name="plus" size={radius * 0.6} />
              ) : null}
            </View>
          </Animated.View>
        );
      })}
      <Animated.View style={[styles.cell, place(0, 0), complete ? breath(1, 1.1) : null]}>
        <Cell look={complete ? 'crownReady' : 'crown'} radius={radius} />
        <View style={styles.inside}>
          <MaterialCommunityIcons color={complete ? '#6e350f' : '#ffd361'} name="crown" size={radius * 0.62} />
          <Text style={[styles.label, { color: complete ? '#3a1a06' : '#ffefcc', fontSize: radius * 0.4, lineHeight: radius * 0.56 }]}>
            {`${percent}%`}
          </Text>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  cell: { position: 'absolute' },
  inside: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: 'Cairo_700Bold', color: '#6e350f' },
});
