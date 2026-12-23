import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useListAccountNotifications } from '@workspace/api-client-react';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useColors } from '@/hooks/useColors';

/** Bell with the number of unread notifications, for signed-in customers. */
export function NotificationBell({ locale }: { locale: 'ar' | 'en' }) {
  const colors = useColors();
  const unread =
    useListAccountNotifications(
      { category: 'all', limit: 1 },
      { query: { retry: false, refetchInterval: 30_000 } },
    ).data?.unreadCount ?? 0;
  return (
    <Pressable
      accessibilityLabel={
        locale === 'ar' ? `الإشعارات، ${unread} غير مقروء` : `Notifications, ${unread} unread`
      }
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/account', params: { section: 'notifications' } } as never)}
      style={[styles.bell, { backgroundColor: colors.secondary, borderColor: colors.border }]}
      testID="home-notifications"
    >
      <MaterialCommunityIcons
        name={unread > 0 ? 'bell-ring-outline' : 'bell-outline'}
        size={21}
        color={colors.foreground}
      />
      {unread > 0 ? (
        <View style={[styles.badge, { borderColor: colors.background }]}>
          <Text style={styles.badgeText}>{unread > 9 ? '9+' : unread}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bell: { width: 42, height: 42, borderRadius: 21, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -4, right: -4, minWidth: 20, height: 20, borderRadius: 10, borderWidth: 2, backgroundColor: '#b91c1c', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  badgeText: { fontFamily: 'Cairo_700Bold', fontSize: 9, lineHeight: 14, color: '#ffffff' },
});
