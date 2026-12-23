import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { HexBadge, type IconName } from '@/components/checkout/CheckoutKit';
import { usePerkText } from '@/components/PerkScreen';
import { useColors } from '@/hooks/useColors';

export type CheckoutStep = { key: string; label: string; icon: IconName; done: boolean; onPress?: () => void };

/** Three honeycomb cells that fill with honey as the order gets complete. */
export function CheckoutProgress({ steps }: { steps: CheckoutStep[] }) {
  const { row } = usePerkText();
  return (
    <View style={[styles.wrap, { flexDirection: row }]} testID="checkout-progress">
      {steps.map((step, index) => (
        <View key={step.key} style={[styles.item, { flexDirection: row }, index === 0 && styles.first]}>
          {index > 0 ? <HoneyLine full={steps.slice(0, index).every((earlier) => earlier.done)} /> : null}
          <Step step={step} />
        </View>
      ))}
    </View>
  );
}

function Step({ step }: { step: CheckoutStep }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityLabel={step.label}
      accessibilityRole="button"
      accessibilityState={{ checked: step.done }}
      disabled={!step.onPress}
      hitSlop={6}
      onPress={step.onPress}
      style={styles.step}
      testID={`checkout-step-${step.key}`}
    >
      <HexBadge filled={step.done} icon={step.done ? 'check-bold' : step.icon} size={32} />
      <Text style={[styles.label, { color: step.done ? colors.foreground : colors.mutedForeground }]}>{step.label}</Text>
    </Pressable>
  );
}

function HoneyLine({ full }: { full: boolean }) {
  const colors = useColors();
  const { isArabic } = usePerkText();
  const [fill] = useState(() => new Animated.Value(0));
  useEffect(() => {
    // Width cannot run on the native driver; this line is tiny, so it costs nothing.
    const animation = Animated.timing(fill, { toValue: full ? 1 : 0, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    animation.start();
    return () => animation.stop();
  }, [fill, full]);
  return (
    <View style={[styles.line, { backgroundColor: colors.border, alignItems: isArabic ? 'flex-end' : 'flex-start' }]}>
      <Animated.View style={[styles.lineFill, { width: fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'flex-start', paddingHorizontal: 26, paddingBottom: 10 },
  item: { flex: 1, alignItems: 'flex-start' },
  first: { flexGrow: 0, flexShrink: 0, flexBasis: 'auto' },
  step: { alignItems: 'center', gap: 2, minWidth: 48 },
  label: { fontFamily: 'Cairo_600SemiBold', fontSize: 12, lineHeight: 18 },
  line: { flex: 1, height: 4, borderRadius: 2, marginTop: 14, overflow: 'hidden' },
  lineFill: { height: 4, borderRadius: 2, backgroundColor: '#f2a516' },
});
