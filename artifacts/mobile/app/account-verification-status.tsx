import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  useGetPharmacistLicense,
  useGetProfessionalApplication,
} from '@workspace/api-client-react';
import { router } from 'expo-router';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';
import { useAuth } from '@/providers/AuthProvider';

export default function AccountVerificationStatusScreen() {
  const { locale } = useAppPreferences();
  const isArabic = locale === 'ar';
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const { accessToken, isSessionReady } = useAuth();
  const authenticated = isSessionReady && Boolean(accessToken);

  const query = useGetProfessionalApplication({
    query: { enabled: authenticated, retry: false },
  });
  const isPharmacist = query.data?.user.accountType === 'pharmacist';
  const licenseQuery = useGetPharmacistLicense({
    query: { enabled: authenticated && isPharmacist, retry: false },
  });

  const statusBarTop =
    Platform.OS === 'web'
      ? Math.max(insets.top, 67)
      : Math.max(insets.top, 8);

  const app = query.data?.application ?? null;
  const approvalStatus = app?.approvalStatus ?? query.data?.user.approvalStatus ?? null;
  const licenseDoc = licenseQuery.data?.document ?? null;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          {
            borderBottomColor: colors.border,
            paddingTop: statusBarTop,
            flexDirection: isArabic ? 'row-reverse' : 'row',
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            router.replace({ pathname: '/account', params: { lang: locale } } as never)
          }
          style={[styles.backBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <MaterialCommunityIcons
            name={isArabic ? 'arrow-right' : 'arrow-left'}
            size={20}
            color={colors.foreground}
          />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>
          {isArabic ? 'حالة التحقق من الحساب' : 'Account Verification Status'}
        </Text>
        <View style={styles.spacer} />
      </View>

      <View style={styles.body}>
        {query.isLoading ? (
          <ActivityIndicator color={colors.primary} size="large" />
        ) : (
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.iconCircle, { backgroundColor: colors.accent }]}>
              <MaterialCommunityIcons
                name={
                  approvalStatus === 'approved'
                    ? 'check-decagram-outline'
                    : approvalStatus === 'rejected'
                      ? 'close-circle-outline'
                      : 'clock-outline'
                }
                size={32}
                color={
                  approvalStatus === 'approved'
                    ? colors.successForeground
                    : approvalStatus === 'rejected'
                      ? colors.destructive
                      : colors.primary
                }
              />
            </View>
            <Text style={[styles.title, { color: colors.foreground }]}>
              {approvalStatus === 'approved'
                ? isArabic
                  ? 'تم اعتماد حسابك المهني'
                  : 'Your professional account is approved'
                : approvalStatus === 'rejected'
                  ? isArabic
                    ? 'تم رفض طلب التسجيل المهني'
                    : 'Your professional application was rejected'
                  : isArabic
                    ? 'طلبك قيد المراجعة الإدارية'
                    : 'Your application is pending administrative review'}
            </Text>
            {app ? (
              <Text style={[styles.meta, { color: colors.mutedForeground }]}>
                {app.businessName} • {app.city}
              </Text>
            ) : null}
            {isPharmacist && licenseDoc ? (
              <Text style={[styles.meta, { color: colors.primary }]}>
                {licenseDoc.reviewStatus === 'approved'
                  ? isArabic
                    ? `وثيقة الترخيص: معتمدة (${licenseDoc.originalFilename})`
                    : `License document: approved (${licenseDoc.originalFilename})`
                  : licenseDoc.reviewStatus === 'rejected'
                    ? isArabic
                      ? `وثيقة الترخيص: مرفوضة — مطلوب إعادة الرفع`
                      : `License document: rejected — resubmission required`
                    : isArabic
                      ? `وثيقة الترخيص: تم الإرسال وبانتظار المراجعة (${licenseDoc.originalFilename})`
                      : `License document: submitted and awaiting review (${licenseDoc.originalFilename})`}
              </Text>
            ) : null}
            <Text style={[styles.desc, { color: colors.mutedForeground }]}>
              {approvalStatus === 'approved'
                ? isArabic
                  ? 'يمكنك الآن الوصول إلى الأسعار المهنية المخصصة لفئتك.'
                  : 'You now have access to professional pricing for your account tier.'
                : isArabic
                  ? 'تم حفظ طلبك في النظام بنجاح. تبقى الأسعار المهنية غير متاحة حتى موافقة الإدارة.'
                  : 'Your application is saved. Professional pricing remains locked until approved by an administrator.'}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                router.replace({ pathname: '/account', params: { lang: locale } } as never)
              }
              style={[styles.btn, { backgroundColor: colors.foreground }]}
            >
              <Text style={[styles.btnText, { color: colors.card }]}>
                {isArabic ? 'العودة إلى حسابي' : 'Back to my account'}
              </Text>
            </Pressable>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    minHeight: 58,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spacer: { width: 38, height: 38 },
  headerTitle: { fontFamily: 'Cairo_700Bold', fontSize: 15 },
  body: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
    maxWidth: 460,
    width: '100%',
    alignSelf: 'center',
  },
  card: {
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 20,
    alignItems: 'center',
    gap: 10,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontFamily: 'Cairo_700Bold', fontSize: 15, textAlign: 'center' },
  meta: { fontFamily: 'Cairo_600SemiBold', fontSize: 12, textAlign: 'center' },
  desc: { fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 20, textAlign: 'center' },
  btn: {
    minHeight: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    width: '100%',
    marginTop: 6,
  },
  btnText: { fontFamily: 'Cairo_700Bold', fontSize: 13 },
});
