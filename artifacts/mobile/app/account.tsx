import { useEffect, useState } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import { useGetAccount, useListAccountNotifications, useLogoutUser } from '@workspace/api-client-react';
import { HoneycombBackground } from '@/components/HoneycombBackground';
import { GuestBottomNavigation, type GuestNavigationTab } from '@/components/GuestBottomNavigation';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { forgetPush } from '@/lib/push';
import { useAuth } from '@/providers/AuthProvider';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';
import { AddressesView } from '@/components/account/AddressesView';
import { ContactView } from '@/components/account/ContactView';
import { AboutView, HelpView, PrivacyCenterView, PrivacyView, SecurityView } from '@/components/account/InfoViews';
import { NotificationsView } from '@/components/account/NotificationsView';
import { OrderDetailView, OrdersView } from '@/components/account/OrdersView';
import { PersonalView } from '@/components/account/PersonalView';
import { LanguageView, PasswordChangeView, SettingsView } from '@/components/account/PreferencesViews';
import { ProfileHome } from '@/components/account/ProfileHome';
import {
  ACCOUNT_SECTIONS, Button, ConfirmModal, EmptyState, ErrorState, LoadingState, errorMessage, useDir, type AccountSection,
} from '@/components/account/shared';

export default function AccountScreen() {
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ section?: string; orderId?: string; orderReference?: string; action?: string }>();
  const { locale } = useAppPreferences();
  const d = useDir(locale);
  const { isSessionReady, accessToken, saveSession, clearAuthFlow } = useAuth();
  const qc = useQueryClient();
  const authed = isSessionReady && Boolean(accessToken);
  const section: AccountSection = ACCOUNT_SECTIONS.includes(params.section as AccountSection) ? (params.section as AccountSection) : 'profile';
  const orderId = typeof params.orderId === 'string' && params.orderId ? params.orderId : null;
  const orderReference = typeof params.orderReference === 'string' && params.orderReference ? params.orderReference : null;

  const account = useGetAccount({ query: { enabled: authed, retry: false } });
  const notifications = useListAccountNotifications(
    { category: 'all', limit: 1 },
    { query: { enabled: authed, retry: false } },
  );
  const logout = useLogoutUser();
  const [ordersPage, setOrdersPage] = useState(1);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  useEffect(() => { if (!authed) setConfirmLogout(false); }, [authed]);
  useEffect(() => {
    if (authed && params.action === 'logout') {
      setConfirmLogout(true);
      router.setParams({ action: undefined });
    }
  }, [authed, params.action]);

  const isWeb = Platform.OS === 'web';
  const topPad = isWeb ? 67 : insets.top;
  const bottomInset = isWeb ? 34 : insets.bottom;

  const open = (s: AccountSection, extra?: Record<string, string>) =>
    router.push({ pathname: '/account', params: { section: s, ...extra } } as never);
  const back = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/account', params: { section: 'profile' } } as never));
  const nav = (tab: GuestNavigationTab) => {
    if (tab === 'account') return router.replace({ pathname: '/account', params: { section: 'profile' } } as never);
    router.push({ pathname: `/${tab}`, params: { lang: locale } } as never);
  };

  const doLogout = async () => {
    setLogoutError(null);
    await forgetPush().catch(() => undefined);
    try {
      await logout.mutateAsync();
    } catch (e) {
      // An already invalid/revoked token cannot revoke again; clear it locally.
      if (!(e && typeof e === 'object' && 'status' in e && e.status === 401)) {
        setLogoutError(errorMessage(e, d.t('تعذر إنهاء الجلسة على الخادم. لم يتم تسجيل خروجك، حاول مرة أخرى.', 'Could not end the session on the server. You are still signed in; please try again.')));
        return;
      }
    }
    try {
      await saveSession(null);
      clearAuthFlow();
      qc.clear();
      setConfirmLogout(false);
      router.replace('/welcome' as never);
    } catch {
      setLogoutError(d.t('انتهت الجلسة على الخادم لكن تعذر مسح التخزين المحلي. حاول مجددًا.', 'The server session ended, but local storage could not be cleared. Please try again.'));
    }
  };

  const unread = notifications.data?.unreadCount ?? 0;
  const data = authed ? account.data : undefined;

  let content;
  if (!isSessionReady || (authed && account.isLoading)) content = <LoadingState />;
  else if (!authed && section === 'settings') {
    content = (
      <SettingsView
        locale={locale}
        account={null}
        onBack={back}
        onOpen={open}
        onLogout={() => {}}
        onSignIn={() => router.push({ pathname: '/login', params: { lang: locale, returnTo: 'account' } } as never)}
      />
    );
  }
  else if (!authed && section === 'language') content = <LanguageView locale={locale} onBack={back} />;
  else if (!authed && section === 'help') content = <HelpView locale={locale} onBack={back} onOpen={open} />;
  else if (!authed && section === 'contact') content = <ContactView locale={locale} account={null} initialOrderReference={orderReference} onBack={back} />;
  else if (!authed && section === 'privacy') content = <PrivacyView locale={locale} onBack={back} />;
  else if (!authed && section === 'privacy-center') content = <PrivacyCenterView locale={locale} onBack={back} onOpen={open} />;
  else if (!authed && section === 'about') content = <AboutView locale={locale} onBack={back} />;
  else if (!authed) {
    content = (
      <EmptyState locale={locale} icon="account-lock-outline" title={d.t('سجّل الدخول للوصول إلى حسابك', 'Sign in to access your account')}
        body={d.t('طلباتك وعناوينك وإعداداتك تظهر هنا بعد تسجيل الدخول.', 'Your orders, addresses and settings appear here after you sign in.')}
        action={<View style={{ alignSelf: 'stretch', gap: 10 }}>
          <Button label={d.t('تسجيل الدخول', 'Sign in')} onPress={() => router.push({ pathname: '/login', params: { lang: locale, returnTo: 'account' } } as never)} testID="account-login" />
          <Button label={d.t('إنشاء حساب', 'Create account')} variant="outline" onPress={() => router.push({ pathname: '/account-type', params: { lang: locale } } as never)} testID="account-register" />
          <Button label={d.t('تواصل معنا', 'Contact Us')} variant="outline" icon="headset" onPress={() => open('contact')} testID="account-guest-contact" />
        </View>} />
    );
  } else if (account.isError || !data) {
    content = <ErrorState locale={locale} message={errorMessage(account.error, d.t('تعذر تحميل الحساب.', 'Could not load your account.'))} onRetry={() => account.refetch()} />;
  } else {
    switch (section) {
      case 'personal': content = <PersonalView locale={locale} account={data} onBack={back} />; break;
      case 'orders': content = <OrdersView locale={locale} enabled={authed} page={ordersPage} onPage={(p) => setOrdersPage(Math.max(1, p))} onOpenOrder={(id) => open('order', { orderId: id })} onBack={back} onShop={() => nav('categories')} />; break;
      case 'order': content = <OrderDetailView
        locale={locale}
        enabled={authed}
        orderId={orderId}
        onBack={back}
        onCart={() => router.push({ pathname: '/cart', params: { lang: locale } } as never)}
        onHelp={(ref) => open('contact', ref ? { orderReference: ref } : undefined)}
        onTrack={(id) => router.push({ pathname: '/order-tracking', params: { lang: locale, orderId: id } } as never)}
      />; break;
      case 'addresses': content = <AddressesView locale={locale} enabled={authed} onBack={back} />; break;
      case 'notifications': content = <NotificationsView locale={locale} enabled={authed} account={data} onBack={back} />; break;
      case 'language': content = <LanguageView locale={locale} onBack={back} />; break;
      case 'settings': content = <SettingsView locale={locale} account={data} onBack={back} onOpen={open} onLogout={() => { setLogoutError(null); setConfirmLogout(true); }} onSignIn={() => router.push({ pathname: '/login', params: { lang: locale, returnTo: 'account' } } as never)} />; break;
      case 'password': content = <PasswordChangeView locale={locale} onBack={back} onForgotPassword={() => router.push({ pathname: '/forgot-password', params: { lang: locale } } as never)} />; break;
      case 'security': content = <SecurityView locale={locale} account={data} onBack={back} onOpen={open} onLogout={() => { setLogoutError(null); setConfirmLogout(true); }} />; break;
      case 'help': content = <HelpView locale={locale} onBack={back} onOpen={open} />; break;
      case 'contact': content = <ContactView locale={locale} account={data} initialOrderReference={orderReference} onBack={back} />; break;
      case 'privacy': content = <PrivacyView locale={locale} onBack={back} />; break;
      case 'privacy-center': content = <PrivacyCenterView locale={locale} onBack={back} onOpen={open} />; break;
      case 'about': content = <AboutView locale={locale} onBack={back} />; break;
      default: content = <ProfileHome locale={locale} account={data} unreadCount={unread} onOpen={open} onLogout={() => { setLogoutError(null); setConfirmLogout(true); }} />;
    }
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <HoneycombBackground />
      {section === 'order' ? (
        <View style={{ flex: 1, paddingTop: topPad + 6 }}>
          {content}
        </View>
      ) : section === 'personal' || section === 'password' || section === 'contact' ? (
        <KeyboardAwareScrollViewCompat
          style={{ flex: 1 }}
          contentContainerStyle={[styles.content, { paddingTop: topPad + 6, flexGrow: 1 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          bottomOffset={88}
          testID={section === 'contact' ? 'contact-form-scroll' : 'personal-form-scroll'}
        >
          {content}
        </KeyboardAwareScrollViewCompat>
      ) : section === 'notifications' ? (
        <View style={{ flex: 1, paddingTop: topPad + 6 }}>
          {content}
        </View>
      ) : (
        <ScrollView contentContainerStyle={[styles.content, { paddingTop: topPad + 6 }]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {content}
        </ScrollView>
      )}
      <GuestBottomNavigation activeTab="account" locale={locale} bottomInset={bottomInset} onNavigate={nav} />
      <ConfirmModal visible={confirmLogout && authed} locale={locale} testID="logout-dialog"
        title={d.t('تسجيل الخروج؟', 'Log out?')}
        body={d.t('سيتم إنهاء جلستك على هذا الجهاز.', 'Your session on this device will be ended.')}
        confirmLabel={d.t('تسجيل الخروج', 'Log out')} busy={logout.isPending} error={logoutError}
        onConfirm={doLogout} onCancel={() => setConfirmLogout(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: 18, paddingBottom: 28, width: '100%', maxWidth: 560, alignSelf: 'center' },
});
