import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform } from 'react-native';

/** Animations run on the phone's UI thread; the browser has no such driver. */
export const nativeDriver = Platform.OS !== 'web';

/** True when the person switched animations off in the phone's settings. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => mounted && setReduced(value))
      .catch(() => undefined);
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      mounted = false;
      listener.remove();
    };
  }, []);
  return reduced;
}

/**
 * A value that keeps going 0 → 1 (and back with `yoyo`) while its screen is open.
 * It stops when another screen covers it, so hidden pages do not use the battery.
 */
export function useLoop(
  duration: number,
  { yoyo = false, pause = 0, linear = false }: { yoyo?: boolean; pause?: number; linear?: boolean } = {},
): Animated.Value {
  const [value] = useState(() => new Animated.Value(0));
  const focused = useIsFocused();
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!focused || reduced) return;
    const easing = linear ? Easing.linear : Easing.inOut(Easing.sin);
    const step = (toValue: number) =>
      Animated.timing(value, { toValue, duration, easing, useNativeDriver: nativeDriver });
    value.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([step(1), ...(yoyo ? [step(0)] : []), Animated.delay(pause)]),
    );
    loop.start();
    return () => loop.stop();
  }, [duration, focused, linear, pause, reduced, value, yoyo]);
  return value;
}

/** Scale for a button that sinks a little under the finger and springs back. */
export function usePressScale(pressedScale = 0.96) {
  const [scale] = useState(() => new Animated.Value(1));
  const to = (toValue: number, bounciness: number) =>
    Animated.spring(scale, { toValue, speed: 32, bounciness, useNativeDriver: nativeDriver }).start();
  return { scale, onPressIn: () => to(pressedScale, 0), onPressOut: () => to(1, 11) };
}
