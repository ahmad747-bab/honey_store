import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { nativeDriver, useReducedMotion } from '@/lib/motion';

const COLORS = ['#ffd361', '#f9b021', '#ee960c', '#ffefcc', '#c76a06', '#ffffff'];

/** One burst of honey-coloured confetti from the middle of its parent. */
export function Confetti({ pieces = 34 }: { pieces?: number }) {
  const reduced = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(0));
  const [bits] = useState(() =>
    Array.from({ length: pieces }, (_, i) => {
      const angle = (Math.PI * 2 * i) / pieces + Math.random() * 0.4;
      const reach = 110 + Math.random() * 150;
      return {
        x: Math.cos(angle) * reach,
        y: Math.sin(angle) * reach - 60,
        fall: 160 + Math.random() * 160,
        turn: `${Math.round(Math.random() * 1080 - 540)}deg`,
        size: 6 + Math.random() * 8,
        color: COLORS[i % COLORS.length],
        round: i % 3 === 0,
      };
    }),
  );

  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: 2200,
      easing: Easing.out(Easing.quad),
      useNativeDriver: nativeDriver,
    });
    animation.start();
    return () => animation.stop();
  }, [progress]);

  if (reduced) return null;
  return (
    <View pointerEvents="none" style={styles.host}>
      {bits.map((bit, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            width: bit.size,
            height: bit.round ? bit.size : bit.size * 1.7,
            borderRadius: bit.round ? bit.size / 2 : 2,
            backgroundColor: bit.color,
            opacity: progress.interpolate({ inputRange: [0, 0.65, 1], outputRange: [1, 1, 0] }),
            transform: [
              { translateX: progress.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, bit.x * 0.85, bit.x] }) },
              { translateY: progress.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, bit.y, bit.y + bit.fall] }) },
              { rotate: progress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', bit.turn] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  host: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', zIndex: 5 },
});
