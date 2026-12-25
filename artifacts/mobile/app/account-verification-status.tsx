import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useGetProfessionalApplication } from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { getAuthErrorMessage } from '@/lib/authErrorMessage';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';
import { useAuth } from '@/providers/AuthProvider';

type Stage = 'pending' | 'info' | 'approved' | 'rejected';

const STAGES: Record<Stage, { icon: 'timer-sand' | 'message-alert-outline' | 'check-decagram-outline' | 'close-octagon-outline'; badge: [string, string]; title: [string, string]; body: [string, string] }> = {
  pending: {
    icon: 'timer-sand',
    badge: ['قيد المراجعة', 'In review'],
    title: ['وصلنا طلبك وعم نراجعه', 'We received your request'],
    body: ['بنبعتلك إشعار أول ما نقرر. لهلأ بتقدر تطلب بالأسعار العادية.', 'We will notify you once we decide. Until then you can order at regular prices.'],
  },
  info: {
    icon: 'message-alert-outline',
    badge: ['ناطرين ردّك', 'Waiting for you'],
    title: ['محتاجين معلومة منك', 'We need something from you'],
    body: ['كمّل المطلوب وابعته، ومنرجع نراجع طلبك.', 'Complete what is missing and send it, and we will review it again.'],
  },
  approved: {
    icon: 'check-decagram-outline',
    badge: ['معتمد', 'Approved'],
    title: ['حسابك معتمد', 'Your account is approved'],
    body: ['أسعارك الخاصة ظاهرة على كل المنتجات.', 'Your trade prices now show on every product.'],
  },
  rejected: {
    icon: 'close-octagon-outline',
    badge: ['غير معتمد', 'Not approved'],
    title: ['ما تم اعتماد حسابك', 'Your account was not approved'],
    body: ['شوف السبب تحت. فيك تعدّل بياناتك وتبعت الطلب من جديد.', 'See the reason below. You can edit your details and send the request again.'],
  },
};

export default function AccountVerificationStatusScreen() {
  const { locale } = useAppPreferences();
  const isArabic = locale === 'ar';
  const t = (pair: [string, string]) => pair[isArabic ? 0 : 1];
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { accessToken, isSessionReady } = useAuth();
  const authenticated = isSessionReady && Boolean(accessToken);
  // The store may decide while this screen is open.
  const query = useGetProfessionalApplication({ query: { enabled: authenticated, retry: false, refetchInterval: 15_000 } as never });
  const app = query.data?.application ?? null;
  const stage: Stage | null = app === null ? null : app.needsReply ? 'info' : app.approvalStatus;

  // A new decision changes the prices and the account badge everywhere in the app.
  const lastStage = useRef<Stage | null>(null);
  useEffect(() => {
    if (stage && lastStage.current && lastStage.current !== stage) void queryClient.invalidateQueries();
    lastStage.current = stage;
  }, [queryClient, stage]);

  const text = { textAlign: isArabic ? 'right' : 'left', writingDirection: isArabic ? 'rtl' : 'ltr' } as const;
  const row = isArabic ? 'row-reverse' : 'row';
  const bottom = Math.max(insets.bottom, Platform.OS === 'web' ? 34 : 16) + 20;
  const go = (pathname: string, params: Record<string, string> = {}) => router.push({ pathname, params: { lang: locale, ...params } } as never);
  const dateLabel = (value: string) => {
    const date = new Date(value);
    return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat(isArabic ? 'ar-SY-u-nu-latn' : 'en', { day: 'numeric', month: 'long', year: 'numeric' }).format(date) : '';
  };
  const button = (label: string, onPress: () => void, testID: string, quiet = false) => (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.button, { backgroundColor: quiet ? colors.card : colors.foreground, borderColor: quiet ? colors.border : colors.foreground, opacity: pressed ? 0.8 : 1 }]}
      testID={testID}
    >
      <Text style={[styles.buttonText, { color: quiet ? colors.foreground : colors.card }]}>{label}</Text>
    </Pressable>
  );
  const message = (icon: 'account-lock-outline' | 'alert-circle-outline' | 'file-document-edit-outline', title: string, body: string, action: React.ReactNode) => (
    <View style={styles.center}>
      <View style={[styles.circle, { backgroundColor: colors.accent, borderColor: colors.primary }]}>
        <MaterialCommunityIcons color={colors.foreground} name={icon} size={32} />
      </View>
      <Text style={[styles.title, { color: colors.foreground }]}>{title}</Text>
      <Text style={[styles.body, { color: colors.mutedForeground }]}>{body}</Text>
      {action}
    </View>
  );

  const content = () => {
    if (!isSessionReady || (authenticated && query.isLoading)) return <View style={styles.center}><ActivityIndicator color={colors.primary} size="large" /></View>;
    if (!authenticated) {
      return message('account-lock-outline', t(['سجّل دخولك أول', 'Sign in first']), t(['حالة الطلب بتظهر بحسابك.', 'Your request status shows in your account.']),
        button(t(['تسجيل الدخول', 'Sign in']), () => go('/login', { returnTo: 'account-verification-status' }), 'status-login'));
    }
    if (query.isError) {
      return message('alert-circle-outline', t(['ما قدرنا نجيب حالة الطلب', 'Could not load your request']), getAuthErrorMessage(query.error, isArabic, t(['تأكد من الإنترنت وجرّب من جديد.', 'Check your connection and try again.'])),
        button(t(['جرّب من جديد', 'Try again']), () => void query.refetch(), 'status-retry'));
    }
    if (!app || !stage) {
      return message('file-document-edit-outline', t(['لسا ما بعتّ طلبك', 'You have not sent your request yet']), t(['عبّي بيانات نشاطك والرقم الرسمي، وابعتها لنراجعها.', 'Fill in your business details and official number, then send them for review.']),
        button(t(['كمّل بياناتك', 'Complete your details']), () => go('/professional-registration'), 'status-start'));
    }

    const look = STAGES[stage];
    const pharmacist = app.accountType === 'pharmacist';
    const rows: Array<[string, string]> = [
      [t(['نوع الحساب', 'Account type']), pharmacist ? t(['صيدلي', 'Pharmacist']) : t(['تاجر', 'Merchant'])],
      [t(['اسم النشاط', 'Business name']), app.businessName],
      [pharmacist ? t(['رقم القيد بالنقابة', 'Syndicate number']) : t(['رقم السجل التجاري', 'Commercial register']), app.referenceNumber ?? t(['ما انكتب', 'Not provided'])],
      [pharmacist ? t(['صورة الرخصة', 'License photo']) : t(['صورة السجل', 'Register photo']), app.hasDocument ? t(['وصلتنا', 'Received']) : t(['ما انرفعت', 'Not uploaded'])],
      [t(['تاريخ الطلب', 'Sent on']), dateLabel(app.submittedAt)],
      ...(app.reviewedAt ? [[t(['تاريخ القرار', 'Decided on']), dateLabel(app.reviewedAt)] as [string, string]] : []),
    ];
    return (
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: bottom }]} showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
        <View style={[styles.card, styles.head, { backgroundColor: colors.card, borderColor: colors.border }]} testID={`status-${stage}`}>
          <View style={[styles.circle, { backgroundColor: colors.accent, borderColor: colors.primary }]}>
            <MaterialCommunityIcons color={stage === 'approved' ? colors.successForeground : stage === 'rejected' ? colors.destructive : colors.foreground} name={look.icon} size={34} />
          </View>
          <View style={[styles.badge, { backgroundColor: colors.accent }]}><Text style={[styles.badgeText, { color: colors.foreground }]}>{t(look.badge)}</Text></View>
          <Text style={[styles.title, { color: colors.foreground }]}>{t(look.title)}</Text>
          <Text style={[styles.body, { color: colors.mutedForeground }]}>{t(look.body)}</Text>
        </View>

        {app.reviewNotes && (stage === 'info' || stage === 'rejected') ? (
          <View style={[styles.card, { backgroundColor: colors.accent, borderColor: colors.primary }]} testID="status-note">
            <Text style={[styles.label, { color: colors.foreground }, text]}>{stage === 'info' ? t(['المطلوب منك', 'What we need']) : t(['السبب', 'Reason'])}</Text>
            <Text style={[styles.note, { color: colors.foreground }, text]}>{app.reviewNotes}</Text>
          </View>
        ) : null}
        {stage === 'info' ? button(t(['كمّل الناقص وابعته', 'Complete and send']), () => go('/professional-registration'), 'status-reply') : null}
        {stage === 'rejected' ? button(t(['عدّل وابعت من جديد', 'Edit and send again']), () => go('/professional-registration'), 'status-reapply') : null}
        {stage === 'approved' ? button(t(['شوف أسعارك', 'See your prices']), () => router.replace({ pathname: '/product-listing', params: { lang: locale } } as never), 'status-shop') : null}

        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {rows.map(([label, value]) => (
            <View key={label} style={[styles.row, { flexDirection: row }]}>
              <Text style={[styles.label, { color: colors.mutedForeground }, text]}>{label}</Text>
              <Text selectable style={[styles.value, { color: colors.foreground, textAlign: isArabic ? 'left' : 'right' }]}>{value}</Text>
            </View>
          ))}
        </View>
        {stage === 'pending' ? button(t(['عدّل بيانات الطلب', 'Edit my request']), () => go('/professional-registration', { edit: '1' }), 'status-edit', true) : null}
        {stage !== 'approved' ? button(t(['كمّل التسوق بحسابي', 'Keep shopping with my account']), () => router.replace({ pathname: '/home', params: { lang: locale } } as never), 'status-home', true) : null}

        {app.reviewHistory.length > 1 ? (
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.value, { color: colors.foreground }, text]}>{t(['اللي صار على الطلب', 'History'])}</Text>
            {app.reviewHistory.map((entry, index) => (
              <View key={`${entry.reviewedAt}-${index}`} style={{ gap: 2 }}>
                <Text style={[styles.label, { color: colors.foreground }, text]}>
                  {`${entry.decision === 'approved' ? t(['انقبل', 'Approved']) : entry.decision === 'rejected' ? t(['ما انقبل', 'Not approved']) : t(['طلبنا معلومة', 'We asked for details'])}، ${dateLabel(entry.reviewedAt)}`}
                </Text>
                {entry.reviewNotes ? <Text style={[styles.note, { color: colors.mutedForeground }, text]}>{entry.reviewNotes}</Text> : null}
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.border, paddingTop: Math.max(insets.top, Platform.OS === 'web' ? 67 : 8), flexDirection: row }]}>
        <Pressable accessibilityLabel={t(['رجوع', 'Back'])} accessibilityRole="button" onPress={() => router.replace({ pathname: '/account', params: { lang: locale } } as never)} style={[styles.back, { backgroundColor: colors.card, borderColor: colors.border }]} testID="status-back">
          <MaterialCommunityIcons color={colors.foreground} name={isArabic ? 'arrow-right' : 'arrow-left'} size={20} />
        </Pressable>
        <Text accessibilityRole="header" style={[styles.headerTitle, { color: colors.foreground }]}>{t(['حالة طلبك', 'Request status'])}</Text>
        <View style={{ width: 38 }} />
      </View>
      {content()}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  back: { width: 38, height: 38, borderRadius: 19, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 16 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12, width: '100%', maxWidth: 440, alignSelf: 'center' },
  content: { width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: 18, paddingTop: 18, gap: 14 },
  card: { borderRadius: 20, borderWidth: 1, padding: 16, gap: 10 },
  head: { alignItems: 'center' },
  circle: { width: 70, height: 70, borderRadius: 35, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  badge: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 3 },
  badgeText: { fontFamily: 'Cairo_700Bold', fontSize: 12 },
  title: { fontFamily: 'ElMessiri_700Bold', fontSize: 18, textAlign: 'center' },
  body: { fontFamily: 'Cairo_400Regular', fontSize: 13, lineHeight: 22, textAlign: 'center' },
  label: { fontFamily: 'Cairo_600SemiBold', fontSize: 12 },
  note: { fontFamily: 'Cairo_400Regular', fontSize: 13, lineHeight: 21 },
  row: { justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  value: { fontFamily: 'Cairo_700Bold', fontSize: 13, flexShrink: 1 },
  button: { minHeight: 48, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, alignSelf: 'stretch' },
  buttonText: { fontFamily: 'Cairo_700Bold', fontSize: 14 },
});
