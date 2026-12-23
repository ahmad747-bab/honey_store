import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Animated, Image, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { nativeDriver, useLoop, useReducedMotion } from '@/lib/motion';
import { useAppColorScheme } from '@/providers/AppPreferencesProvider';

const CREST = 7;

/** A glass jar with honey up to `percent`; the surface moves a little and the product is its label. */
export function HoneyJar({ width, percent, image, onWood }: { width: number; percent: number; image?: string | null; onWood?: boolean }) {
  const height = width * 1.08;
  const reduced = useReducedMotion();
  const onLight = useAppColorScheme() !== 'dark' && !onWood;
  const [level] = useState(() => new Animated.Value(0));
  const wave = useLoop(2600, { linear: true });
  // An almost empty jar still shows a little honey at the bottom.
  const target = percent <= 0 ? 0 : 0.06 + 0.84 * (percent / 100);

  useEffect(() => {
    if (reduced) {
      level.setValue(target);
      return;
    }
    const animation = Animated.spring(level, { toValue: target, speed: 3, bounciness: 5, useNativeDriver: nativeDriver });
    animation.start();
    return () => animation.stop();
  }, [level, reduced, target]);

  const honey: [string, string, string] = percent <= 20 ? ['#ffb14a', '#e0640c', '#a8430a'] : ['#ffd35a', '#f2a516', '#c76a06'];
  return (
    <View style={{ width, alignItems: 'center' }}>
      <LinearGradient
        colors={['#ffd98a', '#c98418', '#8a4d0b']}
        style={{ width: width * 0.72, height: width * 0.16, borderRadius: width * 0.05 }}
      />
      <View style={{ width: width * 0.62, height: width * 0.05, backgroundColor: 'rgba(255,239,204,0.55)' }} />
      <View style={[styles.glass, onLight ? styles.glassOnLight : null, { width, height, borderRadius: width * 0.24 }]}>
        <Animated.View
          style={[
            styles.honey,
            { height, transform: [{ translateY: level.interpolate({ inputRange: [0, 1], outputRange: [height + CREST, 0] }) }] },
          ]}
        >
          <Animated.View
            style={[
              styles.wave,
              { width: width * 2, transform: [{ translateX: wave.interpolate({ inputRange: [0, 1], outputRange: [-width, 0] }) }] },
            ]}
          >
            <Svg height={CREST} width={width * 2}>
              <Path
                d={`M0 ${CREST}V${CREST / 2}Q${width / 4} ${-CREST / 2} ${width / 2} ${CREST / 2}T${width} ${CREST / 2}T${width * 1.5} ${CREST / 2}T${width * 2} ${CREST / 2}V${CREST}Z`}
                fill={honey[0]}
              />
            </Svg>
          </Animated.View>
          <LinearGradient colors={honey} style={StyleSheet.absoluteFill} />
        </Animated.View>
        {image ? (
          <Image
            source={{ uri: image }}
            style={[styles.label, { width: width * 0.56, height: width * 0.56, borderRadius: width * 0.28, top: height * 0.24 }]}
          />
        ) : (
          <View style={[styles.label, { width: width * 0.5, height: width * 0.5, borderRadius: width * 0.25, top: height * 0.27 }]}>
            <MaterialCommunityIcons color="#a65109" name="hexagon-multiple" size={width * 0.26} />
          </View>
        )}
        <View style={[styles.shine, { left: width * 0.09, top: height * 0.14, height: height * 0.5, width: width * 0.07 }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  glass: {
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: 'rgba(255,248,236,0.72)',
    backgroundColor: 'rgba(255,248,236,0.2)',
    alignItems: 'center',
  },
  glassOnLight: { borderColor: '#e3b978', backgroundColor: '#fff3d9' },
  honey: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  wave: { position: 'absolute', top: 1 - CREST, left: 0 },
  label: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: '#ffefcc',
    backgroundColor: '#fff8ec',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shine: { position: 'absolute', borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.55)' },
});
