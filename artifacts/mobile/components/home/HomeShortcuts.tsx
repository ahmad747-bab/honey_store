import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useListMyOrders } from '@workspace/api-client-react';
import { router } from 'expo-router';
import type { ComponentProps } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { AssistantIcon } from '@/components/AssistantIcon';
import { PressableScale } from '@/components/motion/PressableScale';
import { orderStageLabel, orderStages } from '@/lib/order-stage';
import { useColors } from '@/hooks/useColors';
import { useLoop } from '@/lib/motion';

type Icon = ComponentProps<typeof MaterialCommunityIcons>['name'];

/** Small living icons: a scan line, a bubble that talks, a truck that drives. */
function ShortcutIcon({ icon }: { icon: Icon | null }) {
  const colors = useColors();
  const scan = useLoop(1300, { yoyo: true, pause: 500 });
  const talk = useLoop(900, { yoyo: true, pause: 1400 });
  const drive = useLoop(1100, { yoyo: true, pause: 900 });
  if (icon === null) {
    return (
      <Animated.View style={{ transform: [{ scale: talk.interpolate({ inputRange: [0, 1], outputRange: [1, 1.16] }) }] }}>
        <AssistantIcon size={29} />
      </Animated.View>
    );
  }
  if (icon === 'qrcode-scan') {
    return (
      <>
        <MaterialCommunityIcons color={colors.link} name={icon} size={24} />
        <Animated.View
          style={[
            styles.scanLine,
            { backgroundColor: colors.primary, transform: [{ translateY: scan.interpolate({ inputRange: [0, 1], outputRange: [-12, 12] }) }] },
          ]}
        />
      </>
    );
  }
  return (
    <Animated.View style={{ transform: [{ translateX: drive.interpolate({ inputRange: [0, 1], outputRange: [-3, 5] }) }] }}>
      <MaterialCommunityIcons color={colors.link} name={icon} size={24} />
    </Animated.View>
  );
}

/** Under the banner: the order on its way (if any), then scan, assistant and tracking shortcuts. */
export function HomeShortcuts({ locale, signedIn }: { locale: 'ar' | 'en'; signedIn: boolean }) {
  const colors = useColors();
  const isArabic = locale === 'ar';
  const row = isArabic ? 'row-reverse' : 'row';
  const orders = useListMyOrders(
    { status: 'pending_confirmation' },
    { query: { enabled: signedIn, staleTime: 15_000, refetchInterval: 30_000, retry: false } },
  );
  const active = signedIn ? orders.data?.orders[0] : undefined;
  const track = () =>
    active
      ? router.push({ pathname: '/order-tracking', params: { orderId: active.id, lang: locale } })
      : router.push((signedIn
          ? { pathname: '/account', params: { section: 'orders' } }
          : { pathname: '/login', params: { lang: locale } }) as never);

  const shortcuts: Array<{ icon: Icon | null; ar: string; en: string; testID: string; onPress: () => void }> = [
    { icon: 'qrcode-scan', ar: 'امسح العبوة', en: 'Scan a jar', testID: 'home-scan', onPress: () => router.push('/scan' as never) },
    { icon: null, ar: 'اسأل المساعد', en: 'Ask assistant', testID: 'home-assistant', onPress: () => router.push('/assistant' as never) },
    { icon: 'truck-fast-outline', ar: 'وين طلبي؟', en: 'My order', testID: 'home-track', onPress: track },
  ];

  return (
    <View style={styles.wrap}>
      {active ? (
        <PressableScale
          accessibilityRole="button"
          onPress={track}
          style={[styles.order, { backgroundColor: colors.secondary, borderColor: colors.primary, flexDirection: row }]}
          testID="home-active-order"
        >
          <View style={[styles.orderIcon, { backgroundColor: colors.primary }]}>
            <MaterialCommunityIcons name={orderStages.find((stage) => stage.id === active.stage)?.icon ?? 'truck-delivery-outline'} size={22} color={colors.primaryForeground} />
          </View>
          <View style={{ flex: 1, alignItems: isArabic ? 'flex-end' : 'flex-start' }}>
            <Text style={[styles.orderTitle, { color: colors.foreground }]}>
              {isArabic ? `طلبك ${active.reference.replace('#', '')} · ${orderStageLabel(active.stage, 'ar')}` : `Order ${active.reference} · ${orderStageLabel(active.stage, 'en')}`}
            </Text>
            <Text style={[styles.orderHint, { color: colors.mutedForeground }]}>
              {isArabic ? 'اضغط لتتبّعه خطوة بخطوة' : 'Tap to follow it step by step'}
            </Text>
          </View>
          <MaterialCommunityIcons name={isArabic ? 'chevron-left' : 'chevron-right'} size={22} color={colors.foreground} />
        </PressableScale>
      ) : null}
      <View style={[styles.shortcuts, { flexDirection: row }]}>
        {shortcuts.map((item) => (
          <PressableScale
            accessibilityRole="button"
            key={item.testID}
            onPress={item.onPress}
            pressedScale={0.93}
            style={[styles.shortcut, { backgroundColor: colors.card, borderColor: colors.border }]}
            testID={item.testID}
          >
            <View style={[styles.shortcutIcon, { backgroundColor: colors.secondary }]}>
              <ShortcutIcon icon={item.icon} />
            </View>
            <Text numberOfLines={1} style={[styles.shortcutLabel, { color: colors.foreground }]}>
              {isArabic ? item.ar : item.en}
            </Text>
          </PressableScale>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 14, gap: 10 },
  order: { alignItems: 'center', gap: 12, borderRadius: 20, borderWidth: 1, padding: 12 },
  orderIcon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  orderTitle: { fontFamily: 'Cairo_700Bold', fontSize: 14, lineHeight: 22 },
  orderHint: { fontFamily: 'Cairo_400Regular', fontSize: 11, lineHeight: 18 },
  shortcuts: { gap: 10 },
  shortcut: { flex: 1, alignItems: 'center', borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, paddingVertical: 11, gap: 6 },
  shortcutIcon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  scanLine: { position: 'absolute', width: 28, height: 2.5, borderRadius: 2 },
  shortcutLabel: { fontFamily: 'Cairo_600SemiBold', fontSize: 11, lineHeight: 18 },
});
