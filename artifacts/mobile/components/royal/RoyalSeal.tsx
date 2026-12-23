import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useIsFocused } from 'expo-router';
import { useEffect, useEffectEvent, useId, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import { usePerkText } from '@/components/PerkScreen';
import { hexagonPoints } from '@/lib/hexagon';
import { nativeDriver, useLoop } from '@/lib/motion';
import { useShake } from '@/lib/shake';

const SIZE = 236;
const TRACK = 230;
const TICK = 50;
/** Pressing breaks the seal in about 2.5 seconds, a good shake in about the same. */
const HOLD_GAIN = 0.028;
const SHAKE_GAIN = 0.02;
const LOSS = 0.008;

/** Facets of a cut gem: each of the six pieces catches the light differently. */
const FACETS: Array<[string, string]> = [
  ['#ffe9a8', '#f7b52c'],
  ['#ffd361', '#e8930f'],
  ['#f5ad22', '#c76a06'],
  ['#ea980f', '#a8540a'],
  ['#f5ad22', '#c76a06'],
  ['#ffdc80', '#eea01a'],
];

function Facet({ index }: { index: number }) {
  const id = `facet${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const points = hexagonPoints(SIZE / 2, SIZE / 2, SIZE / 2 - 6);
  const [a, b] = [points[index], points[(index + 1) % 6]];
  return (
    <Svg height={SIZE} width={SIZE}>
      <Defs>
        <SvgGradient id={id} x1="0" x2="1" y1="0" y2="1">
          <Stop offset="0" stopColor={FACETS[index][0]} />
          <Stop offset="1" stopColor={FACETS[index][1]} />
        </SvgGradient>
      </Defs>
      <Path
        d={`M${SIZE / 2} ${SIZE / 2}L${a.x} ${a.y}L${b.x} ${b.y}Z`}
        fill={`url(#${id})`}
        stroke={`url(#${id})`}
        strokeLinejoin="round"
        strokeWidth={5}
      />
    </Svg>
  );
}

function Glow() {
  const id = `seal${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const size = SIZE * 1.7;
  return (
    <Svg height={size} width={size}>
      <Defs>
        <RadialGradient cx="50%" cy="50%" id={id} r="50%">
          <Stop offset="0" stopColor="#fff3c4" stopOpacity={0.95} />
          <Stop offset="0.45" stopColor="#f9b021" stopOpacity={0.55} />
          <Stop offset="1" stopColor="#f9b021" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={size / 2} cy={size / 2} fill={`url(#${id})`} r={size / 2} />
    </Svg>
  );
}

const feel = (energy: number) => {
  if (Platform.OS === 'web') return;
  const style = energy > 0.75 ? 'Heavy' : energy > 0.4 ? 'Medium' : 'Light';
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle[style]).catch(() => undefined);
};

/**
 * The sealed cell. Shaking the phone (or pressing the cell) fills it with energy: it trembles,
 * its six pieces part, light comes through, and it bursts. `onBreak` runs at that moment.
 */
export function RoyalSeal({ broken, onBreak }: { broken: boolean; onBreak: () => void }) {
  const { t, row, writing } = usePerkText();
  const focused = useIsFocused();
  const [energy] = useState(() => new Animated.Value(0));
  const [burst] = useState(() => new Animated.Value(0));
  const [step, setStep] = useState(0);
  const power = useRef(0);
  const holding = useRef(false);
  const tremble = useLoop(85, { yoyo: true });
  const float = useLoop(1900, { yoyo: true });
  const wave = useLoop(260, { yoyo: true });
  const listening = focused && !broken;

  const change = (amount: number) => {
    if (power.current >= 1) return;
    const next = Math.min(1, Math.max(0, power.current + amount));
    // Ten steps from sealed to open; each one is felt in the hand.
    if (Math.floor(next * 10) > Math.floor(power.current * 10)) feel(next);
    power.current = next;
    energy.setValue(next);
    setStep(Math.floor(next * 10));
    if (next >= 1) onBreak();
  };
  const tick = useEffectEvent(() => {
    if (holding.current) change(HOLD_GAIN);
    else if (power.current > 0) change(-LOSS);
  });
  const motion = useShake(listening, (force) => change(Math.min(force, 3.5) * SHAKE_GAIN));

  useEffect(() => {
    if (!listening) return;
    const timer = setInterval(tick, TICK);
    return () => clearInterval(timer);
  }, [listening]);

  useEffect(() => {
    if (!broken) {
      // Sealed again after a failed request.
      power.current = 0;
      energy.setValue(0);
      burst.setValue(0);
      return;
    }
    holding.current = false;
    if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    Animated.timing(burst, { toValue: 1, duration: 620, easing: Easing.out(Easing.cubic), useNativeDriver: nativeDriver }).start();
  }, [broken, burst, energy]);

  const gap = Animated.add(Animated.multiply(energy, 11), Animated.multiply(burst, 210));
  const sway = Animated.multiply(Animated.subtract(tremble, 0.5), energy);
  const canShake = motion.access === 'ready' || motion.access === 'ask';
  const title =
    step >= 7
      ? t('قرّبت تنكسر!', 'It is about to break!')
      : step >= 3
        ? t('كمان! عم تتشقّق…', 'More! It is cracking…')
        : canShake
          ? t('هزّ موبايلك', 'Shake your phone')
          : t('اضغط على الخلية وضلّك ضاغط', 'Press the cell and keep holding');
  const hint = canShake
    ? t('أو اضغط على الخلية وضلّك ضاغط', 'Or press the cell and keep holding')
    : t('العرض مخبّى جوّاها', 'The offer is hiding inside');

  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityHint={t('اضغط مطوّلًا لتكسر الخلية', 'Press and hold to break the cell')}
        accessibilityLabel={t('الخلية الملكية المختومة', 'The sealed royal cell')}
        accessibilityRole="button"
        onPressIn={() => {
          holding.current = true;
          if (motion.access === 'ask') void motion.ask();
        }}
        onPressOut={() => {
          holding.current = false;
        }}
        style={styles.stage}
        testID="royal-seal"
      >
        <Animated.View
          pointerEvents="none"
          style={[
            styles.glow,
            {
              opacity: Animated.add(energy.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }), Animated.multiply(burst, -1)),
              transform: [
                {
                  scale: Animated.add(
                    energy.interpolate({ inputRange: [0, 1], outputRange: [0.75, 1.1] }),
                    Animated.multiply(burst, 0.9),
                  ),
                },
              ],
            },
          ]}
        >
          <Glow />
        </Animated.View>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.gem,
            {
              transform: [
                { translateY: float.interpolate({ inputRange: [0, 1], outputRange: [-5, 6] }) },
                { rotate: sway.interpolate({ inputRange: [-0.5, 0.5], outputRange: ['-9deg', '9deg'] }) },
                { translateX: sway.interpolate({ inputRange: [-0.5, 0.5], outputRange: [-9, 9] }) },
              ],
            },
          ]}
        >
          {FACETS.map((_, i) => {
            const angle = (Math.PI / 180) * (60 * i - 60);
            return (
              <Animated.View
                key={i}
                style={[
                  StyleSheet.absoluteFill,
                  {
                    opacity: burst.interpolate({ inputRange: [0, 0.55, 1], outputRange: [1, 0.9, 0] }),
                    transform: [
                      { translateX: Animated.multiply(gap, Math.cos(angle)) },
                      { translateY: Animated.multiply(gap, Math.sin(angle)) },
                      { rotate: burst.interpolate({ inputRange: [0, 1], outputRange: ['0deg', i % 2 ? '80deg' : '-80deg'] }) },
                    ],
                  },
                ]}
              >
                <Facet index={i} />
              </Animated.View>
            );
          })}
          <Animated.View
            style={[
              styles.crown,
              {
                opacity: burst.interpolate({ inputRange: [0, 0.4], outputRange: [1, 0], extrapolate: 'clamp' }),
                transform: [{ scale: burst.interpolate({ inputRange: [0, 1], outputRange: [1, 2.4] }) }],
              },
            ]}
          >
            <MaterialCommunityIcons color="#5a2a0a" name="crown" size={72} />
          </Animated.View>
        </Animated.View>
      </Pressable>

      <Animated.View style={{ alignItems: 'center', gap: 12, opacity: burst.interpolate({ inputRange: [0, 0.4], outputRange: [1, 0], extrapolate: 'clamp' }) }}>
        <View style={[styles.titleRow, { flexDirection: row }]}>
          {canShake ? (
            <Animated.View style={{ transform: [{ rotate: wave.interpolate({ inputRange: [0, 1], outputRange: ['-16deg', '16deg'] }) }] }}>
              <MaterialCommunityIcons color="#ffd361" name="cellphone" size={30} />
            </Animated.View>
          ) : null}
          <Text accessibilityLiveRegion="polite" style={[styles.title, { writingDirection: writing }]} testID="royal-mood">
            {title}
          </Text>
        </View>
        <View style={styles.track}>
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              { transform: [{ translateX: energy.interpolate({ inputRange: [0, 1], outputRange: [-TRACK, 0] }) }] },
            ]}
          >
            <LinearGradient
              colors={['#ee920c', '#ffd361', '#fff3c4']}
              end={{ x: 1, y: 0 }}
              start={{ x: 0, y: 0 }}
              style={[StyleSheet.absoluteFill, { borderRadius: 8 }]}
            />
          </Animated.View>
        </View>
        <Text style={[styles.hint, { writingDirection: writing }]}>{hint}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 26, paddingVertical: 12 },
  stage: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  glow: { position: 'absolute' },
  gem: { width: SIZE, height: SIZE },
  crown: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  titleRow: { alignItems: 'center', gap: 12, minHeight: 44 },
  title: { fontFamily: 'ElMessiri_700Bold', fontSize: 25, lineHeight: 40, color: '#ffd361', textAlign: 'center' },
  track: { width: TRACK, height: 14, borderRadius: 8, overflow: 'hidden', backgroundColor: 'rgba(255,239,204,0.14)' },
  hint: { fontFamily: 'Cairo_400Regular', fontSize: 13, lineHeight: 22, color: '#e8cfa3', textAlign: 'center' },
});
