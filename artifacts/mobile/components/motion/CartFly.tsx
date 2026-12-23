import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cartTabCenter } from '@/components/GuestBottomNavigation';
import { takeFlyOrigin, type FlyOrigin } from '@/lib/cart-fly';
import { nativeDriver, useReducedMotion } from '@/lib/motion';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';
import { useCart } from '@/providers/CartProvider';

const SIZE = 62;

/** The added product flies in an arc from its card to the cart button. */
export function CartFly() {
  const { itemCount } = useCart();
  const { automaticDirection, layoutDirection, locale } = useAppPreferences();
  const rtl = automaticDirection ? locale === 'ar' : layoutDirection === 'rtl';
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const previous = useRef(itemCount);
  const [progress] = useState(() => new Animated.Value(0));
  const [flight, setFlight] = useState<FlyOrigin | null>(null);

  useEffect(() => {
    const grew = itemCount > previous.current;
    previous.current = itemCount;
    if (!grew || reduced) return;
    const origin = takeFlyOrigin();
    if (!origin) return;
    setFlight(origin);
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: 720,
      easing: Easing.inOut(Easing.quad),
      useNativeDriver: nativeDriver,
    }).start(({ finished }) => finished && setFlight(null));
  }, [itemCount, progress, reduced]);

  if (!flight) return null;
  const target = cartTabCenter({ width, height, bottomInset: insets.bottom, rtl });
  const dx = target.x - flight.x;
  const dy = target.y - flight.y;
  const lift = Math.min(150, 70 + Math.abs(dx) * 0.25);
  const steps = [0, 0.2, 0.4, 0.6, 0.8, 1];
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View
        style={[
          styles.drop,
          {
            left: flight.x - SIZE / 2,
            top: flight.y - SIZE / 2,
            opacity: progress.interpolate({ inputRange: [0, 0.08, 0.9, 1], outputRange: [0, 1, 1, 0] }),
            transform: [
              { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, dx] }) },
              {
                translateY: progress.interpolate({
                  inputRange: steps,
                  outputRange: steps.map((t) => dy * t - lift * 4 * t * (1 - t)),
                }),
              },
              { scale: progress.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0.6, 1.08, 0.3] }) },
              { rotate: progress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', dx > 0 ? '200deg' : '-200deg'] }) },
            ],
          },
        ]}
      >
        {flight.image ? <Image resizeMode="cover" source={flight.image} style={styles.image} /> : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  drop: {
    position: 'absolute',
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    borderWidth: 3,
    borderColor: '#f9b021',
    backgroundColor: '#f2a516',
    overflow: 'hidden',
  },
  image: { width: '100%', height: '100%' },
});
