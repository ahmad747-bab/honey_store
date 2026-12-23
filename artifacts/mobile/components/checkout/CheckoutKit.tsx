import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useId, type ComponentProps, type ReactNode } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { usePerkText } from '@/components/PerkScreen';
import { useColors } from '@/hooks/useColors';
import { hexagonPath } from '@/lib/hexagon';
import { useLoop } from '@/lib/motion';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

/** A small honeycomb cell with an icon: gold when `filled`, only outlined otherwise. */
export function HexBadge({ icon, size = 38, filled = true }: { icon: IconName; size?: number; filled?: boolean }) {
  const colors = useColors();
  const path = hexagonPath(size / 2, size / 2, size / 2 - 1.5);
  // Unique per badge: in a browser every open screen shares one document.
  const gradient = `hex${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg height={size} style={StyleSheet.absoluteFill} width={size}>
        <Defs>
          <LinearGradient id={gradient} x1="0" x2="1" y1="0" y2="1">
            <Stop offset="0" stopColor="#ffd361" />
            <Stop offset="1" stopColor="#ee960c" />
          </LinearGradient>
        </Defs>
        <Path
          d={path}
          fill={filled ? `url(#${gradient})` : colors.card}
          stroke={filled ? '#e08c06' : colors.border}
          strokeWidth={filled ? 0.8 : 1.6}
        />
      </Svg>
      <MaterialCommunityIcons color={filled ? '#3a1a06' : colors.mutedForeground} name={icon} size={size * 0.48} />
    </View>
  );
}

/** One white card of the checkout page: honeycomb icon, title, and an optional action. */
export function CheckoutSection({
  icon,
  title,
  note,
  action,
  children,
  testID,
}: {
  icon: IconName;
  title: string;
  note?: string;
  action?: { label: string; icon: IconName; onPress: () => void; testID: string };
  children: ReactNode;
  testID: string;
}) {
  const colors = useColors();
  const { row, align, writing } = usePerkText();
  return (
    <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]} testID={testID}>
      <View style={[styles.sectionHead, { flexDirection: row }]}>
        <HexBadge icon={icon} />
        <View style={styles.flex}>
          <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.foreground, textAlign: align, writingDirection: writing }]}>
            {title}
          </Text>
          {note ? (
            <Text style={[styles.sectionNote, { color: colors.mutedForeground, textAlign: align, writingDirection: writing }]}>{note}</Text>
          ) : null}
        </View>
        {action ? (
          <Pressable
            accessibilityRole="button"
            hitSlop={8}
            onPress={action.onPress}
            style={({ pressed }) => [styles.action, { backgroundColor: colors.secondary, flexDirection: row, opacity: pressed ? 0.7 : 1 }]}
            testID={action.testID}
          >
            <MaterialCommunityIcons color={colors.link} name={action.icon} size={16} />
            <Text style={[styles.actionText, { color: colors.link }]}>{action.label}</Text>
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}

/** Quiet placeholder shown while the order details load. */
export function CheckoutSkeleton() {
  const colors = useColors();
  const pulse = useLoop(900, { yoyo: true });
  const { edge } = usePerkText();
  return (
    <Animated.View accessibilityRole="progressbar" style={[styles.skeleton, { opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 0.55] }) }]}>
      {[128, 150, 210].map((height) => (
        <View key={height} style={[styles.section, { height, backgroundColor: colors.card, borderColor: colors.border, alignItems: edge }]}>
          <View style={[styles.bar, { width: '46%', height: 18, backgroundColor: colors.secondary }]} />
          <View style={[styles.bar, { width: '82%', backgroundColor: colors.muted }]} />
          <View style={[styles.bar, { width: '64%', backgroundColor: colors.muted }]} />
        </View>
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  section: {
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 16,
    gap: 14,
    shadowColor: '#b06a08',
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  sectionHead: { alignItems: 'center', gap: 10 },
  sectionTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 18, lineHeight: 26 },
  sectionNote: { fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 19 },
  action: { minHeight: 36, alignItems: 'center', gap: 4, borderRadius: 18, paddingHorizontal: 12 },
  actionText: { fontFamily: 'Cairo_600SemiBold', fontSize: 12, lineHeight: 19 },
  skeleton: { paddingHorizontal: 16, paddingTop: 12, gap: 14 },
  bar: { height: 13, borderRadius: 8 },
});
