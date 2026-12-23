import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { AccountData } from '@workspace/api-client-react';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { Card, MenuRow, Notice, SectionHeader, useDir, type AccountSection, type Locale } from './shared';

const typeLabels: Record<string, [string, string]> = {
  customer: ['عميل عادي', 'Customer'],
  merchant: ['تاجر', 'Merchant'],
  pharmacist: ['صيدلاني', 'Pharmacist'],
  delivery_agent: ['مندوب توصيل', 'Delivery agent'],
  admin: ['مسؤول', 'Admin'],
};

export function accountTypeLabel(type: string, locale: Locale) {
  const l = typeLabels[type] ?? [type, type];
  return locale === 'ar' ? l[0] : l[1];
}

export function ProfileHome({
  locale, account, unreadCount, onOpen, onLogout,
}: {
  locale: Locale; account: AccountData; unreadCount: number;
  onOpen: (section: AccountSection) => void; onLogout: () => void;
}) {
  const c = useOnboardingColors();
  const d = useDir(locale);
  const u = account.user;
  const pendingPro = u.accountType !== 'customer' && u.approvalStatus === 'pending';
  return (
    <View style={{ gap: 16 }}>
      <SectionHeader
        locale={locale}
        title={d.t('الملف الشخصي', 'Profile')}
        action={
          <Pressable accessibilityRole="button" onPress={() => onOpen('personal')} testID="profile-edit" style={{ flexDirection: d.row, alignItems: 'center', gap: 5 }} hitSlop={8}>
            <MaterialCommunityIcons name="pencil-outline" size={17} color={c.foreground} />
            <Text style={[st.edit, { color: c.foreground }]}>{d.t('تعديل', 'Edit')}</Text>
          </Pressable>
        }
      />
      <Card style={{ padding: 18 }}>
        <View style={{ flexDirection: d.row, alignItems: 'center', gap: 16 }}>
          <View style={[st.avatar, { backgroundColor: c.secondary, borderColor: c.primary }]}>
            <MaterialCommunityIcons name="account-outline" size={34} color={c.foreground} />
          </View>
          <View style={{ flex: 1, gap: 4, alignItems: d.isArabic ? 'flex-end' : 'flex-start' }}>
            <View style={{ flexDirection: d.row, alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <Text style={[st.name, { color: c.foreground, writingDirection: d.writingDirection }]} numberOfLines={2}>{u.fullName}</Text>
              <View style={[st.badge, { backgroundColor: c.accent }]}>
                <Text style={[st.badgeText, { color: c.accentForeground }]}>{accountTypeLabel(u.accountType, locale)}</Text>
              </View>
            </View>
            <Text style={[st.meta, { color: c.mutedForeground }]} numberOfLines={1}>{u.email}</Text>
            <Text style={[st.meta, { color: c.foreground, writingDirection: 'ltr' }]}>{u.phone}</Text>
          </View>
        </View>
      </Card>
      {pendingPro ? <Notice locale={locale} text={d.t('أكمل بيانات التسجيل المهني، ثم انتظر قرار الإدارة. لا تتوفر الأسعار المهنية قبل الاعتماد.', 'Complete your professional application and wait for an admin decision. Professional pricing is unavailable until approval.')} /> : null}
      {!u.phoneVerified ? <Notice locale={locale} text={d.t('رقم الجوال غير موثّق بعد.', 'Your phone number is not verified yet.')} /> : null}

      <Card>
        <MenuRow locale={locale} icon="card-account-details-outline" label={d.t('بياناتي الشخصية', 'Personal details')} onPress={() => onOpen('personal')} testID="profile-row-personal" />
        <MenuRow locale={locale} icon="receipt-text-outline" label={d.t('طلباتي', 'My orders')} onPress={() => onOpen('orders')} testID="profile-row-orders" />
        <MenuRow locale={locale} icon="heart-outline" label={d.t('المفضلة', 'Favourites')} onPress={() => router.push('/favorites' as never)} testID="profile-row-favorites" />
        {u.accountType === 'customer' ? (
          <MenuRow locale={locale} icon="hexagon-multiple-outline" label={d.t('خليتي', 'My hive')} onPress={() => router.push('/hive' as never)} testID="profile-row-hive" />
        ) : null}
        <MenuRow locale={locale} icon="cupboard-outline" label={d.t('خزانتي', 'My cabinet')} onPress={() => router.push('/cabinet' as never)} testID="profile-row-cabinet" />
        {u.accountType === 'customer' ? (
          <MenuRow locale={locale} icon="briefcase-account-outline" label={d.t('التسجيل المهني (تاجر / صيدلي)', 'Professional registration')} onPress={() => router.push({ pathname: '/professional-registration', params: { lang: locale } } as never)} testID="profile-row-professional-registration" />
        ) : null}
        {u.accountType === 'merchant' || u.accountType === 'pharmacist' ? (
          <MenuRow locale={locale} icon="briefcase-account-outline" label={d.t('بيانات التسجيل المهني', 'Professional application details')} onPress={() => router.push({ pathname: '/professional-registration', params: { lang: locale } } as never)} testID="profile-row-professional-application" />
        ) : null}
        {u.accountType === 'admin' ? (
          <MenuRow locale={locale} icon="clipboard-check-outline" label={d.t('مراجعة الطلبات المهنية', 'Review professional applications')} onPress={() => router.push({ pathname: '/admin-professional-applications', params: { lang: locale } } as never)} testID="profile-row-admin-professional-applications" />
        ) : null}
        {u.accountType === 'admin' ? (
          <MenuRow locale={locale} icon="map-marker-distance" label={d.t('إعداد تسعير التوصيل', 'Configure delivery pricing')} onPress={() => router.push({ pathname: '/admin-delivery-pricing', params: { lang: locale } } as never)} testID="profile-row-admin-delivery-pricing" />
        ) : null}
        {u.accountType === 'admin' && u.status === 'active' ? (
          <MenuRow locale={locale} icon="layers-outline" label={d.t('عائلات المنتجات والأحجام', 'Product families & sizes')} onPress={() => router.push({ pathname: '/admin-product-families', params: { lang: locale } } as never)} testID="profile-row-admin-product-families" />
        ) : null}
        {u.accountType === 'admin' ? (
          <MenuRow locale={locale} icon="cash-check" label={d.t('تأكيد استلام المدفوعات', 'Confirm payment receipts')} onPress={() => router.push({ pathname: '/admin-payment-confirmation', params: { lang: locale } } as never)} testID="profile-row-admin-payment-confirmation" />
        ) : null}
        {u.accountType === 'merchant' || u.accountType === 'pharmacist' ? (
          <MenuRow locale={locale} icon="clipboard-text-clock-outline" label={d.t('حالة اعتماد الحساب', 'Account verification status')} onPress={() => router.push({ pathname: '/account-verification-status', params: { lang: locale } } as never)} testID="profile-row-verification-status" />
        ) : null}
        {u.accountType === 'delivery_agent' ? (
          <MenuRow locale={locale} icon="truck-delivery-outline" label={d.t('مهام التوصيل ومشاركة الموقع', 'Delivery tasks & live location')} onPress={() => router.push({ pathname: '/delivery-agent', params: { lang: locale } } as never)} testID="profile-row-delivery-agent" />
        ) : null}
        <MenuRow locale={locale} icon="map-marker-outline" label={d.t('عناوين التوصيل', 'Delivery addresses')} onPress={() => onOpen('addresses')} testID="profile-row-addresses" last />
      </Card>
      <Card>
        <MenuRow locale={locale} icon="chat-processing-outline" label={d.t('اسأل المساعد', 'Ask the assistant')} onPress={() => router.push('/assistant' as never)} testID="profile-row-assistant" />
        <MenuRow locale={locale} icon="qrcode-scan" label={d.t('امسح عبوة', 'Scan a jar')} onPress={() => router.push('/scan' as never)} testID="profile-row-scan" />
        <MenuRow locale={locale} icon="bell-outline" label={d.t('الإشعارات', 'Notifications')} value={unreadCount > 0 ? String(unreadCount) : undefined} onPress={() => onOpen('notifications')} testID="profile-row-notifications" />
        <MenuRow locale={locale} icon="web" label={d.t('اللغة', 'Language')} value={d.t('العربية', 'English')} onPress={() => onOpen('language')} testID="profile-row-language" />
        <MenuRow locale={locale} icon="cog-outline" label={d.t('الإعدادات', 'Settings')} onPress={() => onOpen('settings')} testID="profile-row-settings" />
        <MenuRow locale={locale} icon="face-agent" label={d.t('المساعدة والدعم', 'Help & support')} onPress={() => onOpen('help')} testID="profile-row-help" />
        <MenuRow locale={locale} icon="headset" label={d.t('تواصل معنا', 'Contact Us')} onPress={() => onOpen('contact')} testID="profile-row-contact" />
        <MenuRow locale={locale} icon="shield-lock-outline" label={d.t('سياسة الخصوصية', 'Privacy policy')} onPress={() => onOpen('privacy')} testID="profile-row-privacy" last />
      </Card>
      <Pressable accessibilityRole="button" onPress={onLogout} testID="profile-logout" style={[st.logout, { borderColor: c.border, backgroundColor: c.card, flexDirection: d.row }]}>
        <MaterialCommunityIcons name="logout" size={19} color={c.destructive} style={{ transform: [{ scaleX: d.isArabic ? -1 : 1 }] }} />
        <Text style={[st.logoutText, { color: c.destructive }]}>{d.t('تسجيل الخروج', 'Log out')}</Text>
      </Pressable>
    </View>
  );
}

const st = StyleSheet.create({
  edit: { fontFamily: 'Cairo_500Medium', fontSize: 14 },
  avatar: { width: 72, height: 72, borderRadius: 36, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: 'Cairo_600SemiBold', fontSize: 17 },
  badge: { paddingHorizontal: 10, paddingVertical: 2, borderRadius: 999 },
  badgeText: { fontFamily: 'Cairo_600SemiBold', fontSize: 11 },
  meta: { fontFamily: 'Cairo_400Regular', fontSize: 12 },
  logout: { minHeight: 58, borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center', gap: 10 },
  logoutText: { fontFamily: 'Cairo_700Bold', fontSize: 15 },
});
