import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, PanResponder, Platform, StyleSheet, Text, View } from 'react-native';
import { Bee } from '@/components/checkout/Bee';
import { usePerkText } from '@/components/PerkScreen';
import { useLoop } from '@/lib/motion';

const KNOB = 54;
const GAP = 4;
/** How much of the way the bee must travel for the order to count as confirmed. */
const ENOUGH = 0.7;

const buzz = (kind: 'start' | 'done') => {
  if (Platform.OS === 'web') return;
  void (kind === 'start'
    ? Haptics.selectionAsync()
    : Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
  ).catch(() => undefined);
};

/** Drag the bee home to the hive to send the order. A tap only shows the way, so no order goes by accident. */
export function SlideToConfirm({
  label,
  busyLabel,
  ready,
  busy,
  done,
  onConfirm,
  onBlocked,
}: {
  label: string;
  busyLabel: string;
  /** False while something is missing; a touch then calls `onBlocked`. */
  ready: boolean;
  busy: boolean;
  done: boolean;
  onConfirm: () => void;
  onBlocked: () => void;
}) {
  const { isArabic, row } = usePerkText();
  const sign = isArabic ? -1 : 1;
  const [width, setWidth] = useState(0);
  const travel = Math.max(1, width - KNOB - GAP * 2);
  const [position] = useState(() => new Animated.Value(0));
  const guide = useLoop(1500);
  const live = useRef({ travel, sign, ready, locked: false, onConfirm, onBlocked });
  const wasBusy = useRef(false);

  useEffect(() => {
    live.current = { ...live.current, travel, sign, ready, onConfirm, onBlocked };
  });

  // The order failed: the bee flies back so the customer can try again.
  useEffect(() => {
    if (wasBusy.current && !busy && !done) {
      live.current.locked = false;
      Animated.spring(position, { toValue: 0, speed: 10, bounciness: 8, useNativeDriver: false }).start();
    }
    wasBusy.current = busy;
  }, [busy, done, position]);

  const [finish] = useState(() => () => {
    const now = live.current;
    if (now.locked) return;
    if (!now.ready) {
      now.onBlocked();
      return;
    }
    now.locked = true;
    buzz('done');
    Animated.timing(position, { toValue: now.travel, duration: 170, easing: Easing.out(Easing.quad), useNativeDriver: false }).start(() => live.current.onConfirm());
  });

  const [pan] = useState(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        if (live.current.ready && !live.current.locked) buzz('start');
      },
      onPanResponderMove: (_, gesture) => {
        const now = live.current;
        if (!now.ready || now.locked) return;
        position.setValue(Math.min(now.travel, Math.max(0, gesture.dx * now.sign)));
      },
      onPanResponderRelease: (_, gesture) => {
        const now = live.current;
        if (now.locked) return;
        const moved = gesture.dx * now.sign;
        if (!now.ready) {
          now.onBlocked();
        } else if (moved >= now.travel * ENOUGH) {
          finish();
        } else if (Math.abs(gesture.dx) < 8) {
          Animated.sequence([
            Animated.timing(position, { toValue: 46, duration: 190, easing: Easing.out(Easing.quad), useNativeDriver: false }),
            Animated.spring(position, { toValue: 0, speed: 12, bounciness: 14, useNativeDriver: false }),
          ]).start();
        } else {
          Animated.spring(position, { toValue: 0, speed: 14, bounciness: 9, useNativeDriver: false }).start();
        }
      },
      onPanResponderTerminate: () => {
        if (!live.current.locked) Animated.spring(position, { toValue: 0, speed: 14, bounciness: 6, useNativeDriver: false }).start();
      },
    }),
  );

  const sent = busy || done;
  // Keyboards and screen readers cannot drag, so for them activating it confirms.
  const webProps =
    Platform.OS === 'web'
      ? ({
          onKeyDown: (event: { key: string; preventDefault: () => void }) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            finish();
          },
        } as object)
      : null;

  return (
    <View
      {...pan.panHandlers}
      {...webProps}
      accessibilityActions={[{ name: 'activate' }]}
      accessibilityLabel={sent ? busyLabel : label}
      accessibilityRole="button"
      accessibilityState={{ disabled: !ready, busy }}
      accessible
      onAccessibilityAction={finish}
      onAccessibilityTap={finish}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={[styles.track, !ready && styles.trackIdle, Platform.OS === 'web' && (WEB_TOUCH as object)]}
      tabIndex={0}
      testID="checkout-confirm"
    >
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { transform: [{ translateX: Animated.multiply(Animated.subtract(position, travel), sign) }], opacity: ready ? 1 : 0 }]}
      >
        <LinearGradient
          colors={isArabic ? ['#ffd361', '#ee960c'] : ['#ee960c', '#ffd361']}
          end={{ x: 1, y: 0 }}
          start={{ x: 0, y: 0 }}
          style={styles.honey}
        />
      </Animated.View>

      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.labelWrap, { flexDirection: row }, isArabic ? styles.labelArabic : styles.labelEnglish]}>
        {sent ? (
          <Text style={[styles.label, styles.labelSent]}>{busyLabel}</Text>
        ) : (
          <Animated.View
            style={[styles.labelRow, { flexDirection: row, opacity: position.interpolate({ inputRange: [0, travel * 0.45 + 1], outputRange: [1, 0], extrapolate: 'clamp' }) }]}
          >
            <Text numberOfLines={1} style={styles.label}>{label}</Text>
            {ready ? (
              <View style={{ flexDirection: row }}>
                {[0, 1, 2].map((i) => (
                  <Animated.View
                    key={i}
                    style={{ marginHorizontal: -5, opacity: guide.interpolate({ inputRange: [0, 0.18 + i * 0.18, 0.4 + i * 0.18, 1], outputRange: [0.25, 0.25, 1, 0.25] }) }}
                  >
                    <MaterialCommunityIcons color="#ffd361" name={isArabic ? 'chevron-left' : 'chevron-right'} size={20} />
                  </Animated.View>
                ))}
              </View>
            ) : null}
          </Animated.View>
        )}
      </View>

      {ready ? (
        <View pointerEvents="none" style={[styles.hive, isArabic ? { left: 14 } : { right: 14 }]}>
          <MaterialCommunityIcons color="#ffd361" name="beehive-outline" size={26} />
        </View>
      ) : null}

      <Animated.View
        pointerEvents="none"
        style={[styles.knob, isArabic ? { right: GAP } : { left: GAP }, { transform: [{ translateX: Animated.multiply(position, sign) }] }]}
      >
        <LinearGradient colors={ready ? ['#fff3d2', '#ffd361'] : ['#8a5a32', '#6b3f1d']} style={styles.knobFill}>
          {busy ? (
            <ActivityIndicator color="#3a1a06" size="small" />
          ) : ready && !done ? (
            <Bee flip={!isArabic} size={42} />
          ) : (
            <MaterialCommunityIcons color={ready ? '#3a1a06' : '#e6c894'} name={done ? 'check-bold' : 'lock-outline'} size={28} />
          )}
        </LinearGradient>
      </Animated.View>
    </View>
  );
}

// The page must not scroll or select text while a finger drags the bee in a browser.
const WEB_TOUCH = { touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none', cursor: 'grab', outlineOffset: 3 };

const styles = StyleSheet.create({
  track: {
    height: KNOB + GAP * 2,
    borderRadius: (KNOB + GAP * 2) / 2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,211,97,0.55)',
    backgroundColor: 'rgba(255,211,97,0.13)',
    overflow: 'hidden',
  },
  trackIdle: { borderColor: 'rgba(230,200,148,0.3)', backgroundColor: 'rgba(230,200,148,0.1)' },
  honey: { flex: 1, borderRadius: (KNOB + GAP * 2) / 2 },
  labelWrap: { alignItems: 'center', justifyContent: 'center' },
  labelArabic: { paddingRight: KNOB, paddingLeft: 40 },
  labelEnglish: { paddingLeft: KNOB, paddingRight: 40 },
  labelRow: { alignItems: 'center', gap: 12 },
  label: { fontFamily: 'Cairo_700Bold', fontSize: 16, lineHeight: 27, color: '#ffefcc' },
  labelSent: { color: '#3a1a06' },
  hive: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center' },
  knob: { position: 'absolute', top: GAP, width: KNOB, height: KNOB, borderRadius: KNOB / 2, overflow: 'hidden' },
  knobFill: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
