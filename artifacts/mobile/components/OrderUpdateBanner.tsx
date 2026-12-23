import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  getGetOrderQueryKey,
  getGetOrderTrackingQueryKey,
  getListMyOrdersQueryKey,
  useGetAccount,
  useListAccountNotifications,
  type AccountNotification,
} from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router, usePathname } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { perkScreen } from '@/lib/perkNotice';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';
import { useAuth } from '@/providers/AuthProvider';

const SHOW_MS = 6_000;

/** Slides down on any screen when an order moves forward ("your order is on the way"). */
export function OrderUpdateBanner() {
  const { accessToken, isSessionReady } = useAuth();
  const enabled = isSessionReady && Boolean(accessToken);
  const { locale } = useAppPreferences();
  const isArabic = locale === 'ar';
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const pathRef = useRef(pathname);
  const queryClient = useQueryClient();
  const account = useGetAccount({ query: { enabled, retry: false, staleTime: 60_000 } });
  const wanted = account.data?.preferences.inAppNotifications !== false;
  const latest = useListAccountNotifications(
    { category: 'all', limit: 1 },
    { query: { enabled, retry: false, refetchInterval: 15_000 } },
  ).data?.notifications[0];
  const lastSeen = useRef<{ token: string | null; id: string | null } | null>(null);
  const [shown, setShown] = useState<AccountNotification | null>(null);
  const [slide] = useState(() => new Animated.Value(0));

  useEffect(() => {
    pathRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    if (!enabled) {
      lastSeen.current = null;
      setShown(null);
      return;
    }
    if (!latest) return;
    // What was already there when the app opened is not news.
    const known = lastSeen.current?.token === accessToken ? lastSeen.current?.id : null;
    lastSeen.current = { token: accessToken, id: latest.id };
    if (!known || known === latest.id || latest.readAt) return;
    void queryClient.invalidateQueries({ queryKey: getListMyOrdersQueryKey() });
    void queryClient.invalidateQueries({ queryKey: ['/api/hive'] });
    void queryClient.invalidateQueries({ queryKey: ['/api/jars'] });
    if (latest.relatedEntityId) {
      void queryClient.invalidateQueries({ queryKey: getGetOrderQueryKey(latest.relatedEntityId) });
      void queryClient.invalidateQueries({ queryKey: getGetOrderTrackingQueryKey(latest.relatedEntityId) });
    }
    // The page shown after sending an order already says the store received it.
    if (!wanted || (latest.type === 'order_pending' && pathRef.current === '/order-confirmation')) return;
    setShown(latest);
    if (Platform.OS !== 'web') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  }, [accessToken, enabled, latest, queryClient, wanted]);

  useEffect(() => {
    if (!shown) return;
    const move = (toValue: number) =>
      Animated.timing(slide, { toValue, duration: 260, useNativeDriver: Platform.OS !== 'web' });
    move(1).start();
    const timer = setTimeout(() => move(0).start(() => setShown(null)), SHOW_MS);
    return () => clearTimeout(timer);
  }, [shown, slide]);

  if (!shown) return null;
  const open = () => {
    setShown(null);
    const orderId = shown.relatedEntityType === 'order' ? shown.relatedEntityId : null;
    const perk = perkScreen(shown.type);
    if (perk) {
      router.push(perk as never);
    } else if (!orderId) {
      router.push({ pathname: '/account', params: { section: 'notifications' } } as never);
    } else if (pathname !== '/order-tracking') {
      router.push({ pathname: '/order-tracking', params: { orderId, lang: locale } });
    }
  };

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        styles.host,
        {
          top: insets.top + 10,
          opacity: slide,
          transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [-90, 0] }) }],
        },
      ]}
    >
      <Pressable
        accessibilityLiveRegion="polite"
        accessibilityRole="button"
        onPress={open}
        style={[styles.banner, { flexDirection: isArabic ? 'row-reverse' : 'row' }]}
        testID="order-update-banner"
      >
        <View style={styles.icon}>
          <MaterialCommunityIcons name="bell-ring" size={20} color="#3a1a06" />
        </View>
        <View style={{ flex: 1, alignItems: isArabic ? 'flex-end' : 'flex-start' }}>
          <Text numberOfLines={1} style={styles.title}>
            {isArabic ? shown.titleAr : shown.titleEn}
          </Text>
          <Text
            numberOfLines={2}
            style={[styles.body, { textAlign: isArabic ? 'right' : 'left', writingDirection: isArabic ? 'rtl' : 'ltr' }]}
          >
            {isArabic ? shown.bodyAr : shown.bodyEn}
          </Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: 12, right: 12, zIndex: 50, alignItems: 'center' },
  banner: {
    width: '100%',
    maxWidth: 520,
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#3a1a06',
    borderColor: '#f2a516',
    borderWidth: 1.5,
    borderRadius: 22,
    padding: 12,
    shadowColor: '#3a1a06',
    shadowOpacity: 0.3,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  icon: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#f9b021', alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: 'Cairo_700Bold', fontSize: 14, lineHeight: 23, color: '#ffd361' },
  body: { fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 20, color: '#ffefcc' },
});
