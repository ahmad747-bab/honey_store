import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  useGetPharmacistLicense,
  useGetProfessionalApplication,
  useResendVerification,
} from '@workspace/api-client-react';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ApprovalStatus } from '@workspace/api-client-react';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';
import { useAuth } from '@/providers/AuthProvider';
import { getAuthErrorMessage } from '@/lib/authErrorMessage';

export default function AccountVerificationStatusScreen() {
  const { locale } = useAppPreferences();
  const isArabic = locale === 'ar';
  const textAlign = isArabic ? 'right' : 'left';
  const writingDirection = isArabic ? 'rtl' : 'ltr';
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const { accessToken, isSessionReady, setPendingVerification } = useAuth();
  const authenticated = isSessionReady && Boolean(accessToken);
  const resendMutation = useResendVerification();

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
  const [tabOverride, setTabOverride] = useState<ApprovalStatus | null>(null);
  const [contactVerificationError, setContactVerificationError] = useState<
    string | null
  >(null);
  const actualStatus: ApprovalStatus | null = app?.approvalStatus ?? null;
  const selectedStatus = tabOverride ?? actualStatus ?? 'pending';
  const tabItems: Array<{
    status: ApprovalStatus;
    label: string;
    en: string;
  }> = [
    { status: 'pending', label: 'قيد المراجعة', en: 'In review' },
    { status: 'approved', label: 'معتمد', en: 'Approved' },
    { status: 'rejected', label: 'مرفوض', en: 'Rejected' },
  ];
  const dateLabel = (date: Date | string | null | undefined) => {
    if (!date) return isArabic ? 'غير متوفر' : 'Not available';
    const parsed = date instanceof Date ? date : new Date(date);
    if (!Number.isFinite(parsed.getTime())) {
      return isArabic ? 'غير متوفر' : 'Not available';
    }
    return new Intl.DateTimeFormat(isArabic ? 'ar-SY-u-nu-latn' : 'en', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    }).format(parsed);
  };
  const actualStatusLabel =
    actualStatus === 'approved'
      ? isArabic ? 'معتمد' : 'Approved'
      : actualStatus === 'rejected'
        ? isArabic ? 'مرفوض' : 'Rejected'
        : actualStatus === 'pending'
          ? isArabic ? 'قيد المراجعة' : 'In review'
          : isArabic ? 'لا يوجد طلب' : 'No application';
  const currentTabLabel =
    tabItems.find((tab) => tab.status === selectedStatus)?.[
      isArabic ? 'label' : 'en'
    ] ?? actualStatusLabel;
  const tabMatchesApplication =
    Boolean(app) && actualStatus === selectedStatus;
  const applicationIsPharmacist = app?.accountType === 'pharmacist';
  const licenseStatusText = !applicationIsPharmacist
    ? isArabic ? 'غير مطلوبة للتاجر' : 'Not required for merchants'
    : licenseDoc?.reviewStatus === 'approved'
      ? isArabic ? 'معتمدة' : 'Approved'
      : licenseDoc?.reviewStatus === 'rejected'
        ? isArabic ? 'مرفوضة • مطلوب إعادة الرفع' : 'Rejected • resubmission required'
        : licenseDoc?.reviewStatus === 'submitted'
          ? isArabic ? 'تم الاستلام • قيد التدقيق' : 'Received • under review'
          : isArabic ? 'لم يتم رفعها بعد' : 'Not uploaded yet';
  const statusIcon =
    actualStatus === 'approved'
      ? 'check-decagram-outline'
      : actualStatus === 'rejected'
        ? 'close-octagon-outline'
        : 'timer-sand';
  const goToCurrentApplication = () => {
    if (actualStatus) setTabOverride(actualStatus);
  };
  const startContactVerification = async (channel: 'email' | 'phone') => {
    const user = query.data?.user;
    const contact = channel === 'email' ? user?.email : user?.phone;
    if (!contact || resendMutation.isPending) return;
    setContactVerificationError(null);
    try {
      const result = await resendMutation.mutateAsync({
        data: { contact, channel, purpose: 'registration' },
      });
      setPendingVerification({
        contact,
        channel,
        purpose: 'registration',
        delivery: result.verification,
      });
      router.push({
        pathname: '/otp-verification',
        params: { lang: locale, contactType: channel },
      } as never);
    } catch (error) {
      setContactVerificationError(
        getAuthErrorMessage(
          error,
          isArabic,
          isArabic
            ? 'تعذر إرسال رمز التحقق. حاول مجددًا.'
            : 'Could not send the verification code. Please retry.',
        ),
      );
    }
  };
  const professionalUser =
    query.data?.user.accountType === 'merchant' ||
    query.data?.user.accountType === 'pharmacist';
  const contactVerificationCard =
    professionalUser &&
    (!query.data?.user.emailVerified || !query.data.user.phoneVerified) ? (
      <View
        style={[
          styles.contactVerificationCard,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
        testID="professional-contact-verification"
      >
        <Text
          style={[
            styles.statusTitle,
            { color: colors.foreground, textAlign, writingDirection },
          ]}
        >
          {isArabic ? 'تحقق من وسائل الاتصال' : 'Verify contact methods'}
        </Text>
        <Text
          style={[
            styles.description,
            { color: colors.mutedForeground, textAlign, writingDirection },
          ]}
        >
          {isArabic
            ? 'تتطلب الموافقة الإدارية توثيق البريد الإلكتروني ورقم الهاتف.'
            : 'Administrative approval requires a verified email address and phone number.'}
        </Text>
        {!query.data?.user.emailVerified ? (
          <Pressable
            accessibilityRole="button"
            disabled={resendMutation.isPending}
            onPress={() => void startContactVerification('email')}
            style={[
              styles.primaryButton,
              { backgroundColor: colors.foreground, opacity: resendMutation.isPending ? 0.65 : 1 },
            ]}
            testID="verify-professional-email"
          >
            <Text style={[styles.primaryButtonText, { color: colors.card }]}>
              {isArabic ? 'إرسال رمز إلى البريد' : 'Send email verification code'}
            </Text>
          </Pressable>
        ) : null}
        {!query.data?.user.phoneVerified ? (
          <Pressable
            accessibilityRole="button"
            disabled={resendMutation.isPending}
            onPress={() => void startContactVerification('phone')}
            style={[
              styles.primaryButton,
              { backgroundColor: colors.foreground, opacity: resendMutation.isPending ? 0.65 : 1 },
            ]}
            testID="verify-professional-phone"
          >
            <Text style={[styles.primaryButtonText, { color: colors.card }]}>
              {isArabic ? 'إرسال رمز إلى الهاتف' : 'Send phone verification code'}
            </Text>
          </Pressable>
        ) : null}
        {contactVerificationError ? (
          <Text
            style={[
              styles.description,
              { color: colors.destructive, textAlign, writingDirection },
            ]}
            accessibilityRole="alert"
          >
            {contactVerificationError}
          </Text>
        ) : null}
      </View>
    ) : null;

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

      {query.isLoading || (isPharmacist && licenseQuery.isLoading) ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : !authenticated ? (
        <View style={styles.center}>
          <View style={[styles.iconCircle, { backgroundColor: colors.accent }]}>
            <MaterialCommunityIcons
              name="account-lock-outline"
              size={30}
              color={colors.foreground}
            />
          </View>
          <Text style={[styles.title, { color: colors.foreground }]}>
            {isArabic ? 'سجّل الدخول لعرض حالة طلبك' : 'Sign in to view your application status'}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              router.push({
                pathname: '/login',
                params: { lang: locale, returnTo: 'account-verification-status' },
              } as never)
            }
            style={[styles.primaryButton, { backgroundColor: colors.foreground }]}
          >
            <Text style={[styles.primaryButtonText, { color: colors.card }]}>
              {isArabic ? 'تسجيل الدخول' : 'Sign in'}
            </Text>
          </Pressable>
        </View>
      ) : query.isError ? (
        <View style={styles.center}>
          <Text style={[styles.title, { color: colors.foreground }]}>
            {isArabic ? 'تعذر تحميل حالة الطلب' : 'Could not load application status'}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => void query.refetch()}
            style={[styles.primaryButton, { backgroundColor: colors.foreground }]}
          >
            <Text style={[styles.primaryButtonText, { color: colors.card }]}>
              {isArabic ? 'إعادة المحاولة' : 'Try again'}
            </Text>
          </Pressable>
        </View>
      ) : !app ? (
        <View style={styles.center}>
          {contactVerificationCard}
          <View style={[styles.iconCircle, { backgroundColor: colors.accent }]}>
            <MaterialCommunityIcons
              name="file-document-outline"
              size={30}
              color={colors.foreground}
            />
          </View>
          <Text style={[styles.title, { color: colors.foreground }]}>
            {isArabic ? 'لا يوجد طلب تسجيل مهني' : 'No professional application yet'}
          </Text>
          <Text style={[styles.description, { color: colors.mutedForeground }]}>
            {isArabic
              ? 'قدّم طلبك المهني أولًا، وستظهر حالة المراجعة هنا.'
              : 'Submit a professional application first. Its review status will appear here.'}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              router.push({
                pathname: '/professional-registration',
                params: { lang: locale },
              } as never)
            }
            style={[styles.primaryButton, { backgroundColor: colors.foreground }]}
          >
            <Text style={[styles.primaryButtonText, { color: colors.card }]}>
              {isArabic ? 'التسجيل المهني' : 'Professional registration'}
            </Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[
            styles.content,
            {
              paddingTop: 20,
              paddingBottom: Math.max(insets.bottom, Platform.OS === 'web' ? 34 : 16) + 20,
            },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {contactVerificationCard}
          <View
            accessibilityRole="tablist"
            style={[
              styles.tabBar,
              { backgroundColor: colors.secondary, flexDirection: isArabic ? 'row-reverse' : 'row' },
            ]}
          >
            {tabItems.map((tab) => {
              const active = selectedStatus === tab.status;
              return (
                <Pressable
                  key={tab.status}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  onPress={() => setTabOverride(tab.status)}
                  style={[
                    styles.tab,
                    active && { backgroundColor: colors.card },
                  ]}
                  testID={`verification-tab-${tab.status}`}
                >
                  <Text
                    style={[
                      styles.tabText,
                      { color: active ? colors.foreground : colors.mutedForeground },
                    ]}
                  >
                    {isArabic ? tab.label : tab.en}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {tabMatchesApplication ? (
            <>
              <View
                style={[
                  styles.statusCard,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <View
                  style={[
                    styles.statusIconCircle,
                    { backgroundColor: colors.accent, borderColor: colors.primary },
                  ]}
                >
                  <MaterialCommunityIcons
                    name={statusIcon}
                    size={38}
                    color={
                      actualStatus === 'approved'
                        ? colors.successForeground
                        : actualStatus === 'rejected'
                          ? colors.destructive
                          : colors.foreground
                    }
                  />
                </View>
                <View style={[styles.statusBadge, { backgroundColor: colors.accent }]}>
                  <Text style={[styles.statusBadgeText, { color: colors.foreground }]}>
                    {actualStatusLabel}
                  </Text>
                </View>
                <Text style={[styles.statusTitle, { color: colors.foreground, textAlign }]}>
                  {actualStatus === 'approved'
                    ? isArabic ? 'تم اعتماد حسابك المهني' : 'Your professional account is approved'
                    : actualStatus === 'rejected'
                      ? isArabic ? 'تم رفض طلبك المهني' : 'Your application was rejected'
                      : isArabic ? 'طلبك قيد المراجعة الإدارية' : 'Your application is under review'}
                </Text>
                <Text style={[styles.description, { color: colors.mutedForeground, textAlign }]}>
                  {actualStatus === 'approved'
                    ? isArabic
                      ? 'تم اعتماد حسابك رسميًا. أصبحت الأسعار المهنية متاحة لحسابك.'
                      : 'Your account is officially approved. Professional pricing is now available.'
                    : actualStatus === 'rejected'
                      ? isArabic
                        ? 'راجع ملاحظات الإدارة أدناه لمعرفة سبب الرفض والخطوة المطلوبة.'
                        : 'Review the administrator’s note below to understand the decision and next step.'
                      : isArabic
                        ? 'طلبك بانتظار مراجعة الإدارة. تبقى الأسعار المهنية غير متاحة حتى اعتماد الحساب رسميًا.'
                        : 'Your application is waiting for administrative review. Professional pricing stays locked until approval.'}
                </Text>
              </View>

              <View
                style={[
                  styles.detailsCard,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <DetailRow
                  label={isArabic ? 'نوع الحساب المطلوب' : 'Requested account type'}
                  value={
                    app.accountType === 'pharmacist'
                      ? isArabic ? 'صيدلي / صيدلية' : 'Pharmacist / Pharmacy'
                      : isArabic ? 'تاجر' : 'Merchant'
                  }
                  isArabic={isArabic}
                  colors={colors}
                />
                <DetailRow
                  label={isArabic ? 'تاريخ التقديم' : 'Submitted on'}
                  value={dateLabel(app.submittedAt)}
                  isArabic={isArabic}
                  colors={colors}
                />
                <DetailRow
                  label={isArabic ? 'حالة وثيقة الترخيص' : 'License document status'}
                  value={licenseStatusText}
                  isArabic={isArabic}
                  colors={colors}
                />
                {applicationIsPharmacist && licenseDoc?.reviewedAt ? (
                  <DetailRow
                    label={isArabic ? 'تاريخ تدقيق الترخيص' : 'License review date'}
                    value={dateLabel(licenseDoc.reviewedAt)}
                    isArabic={isArabic}
                    colors={colors}
                  />
                ) : null}
                {app.reviewedAt ? (
                  <DetailRow
                    label={isArabic ? 'تاريخ قرار الإدارة' : 'Administrative decision date'}
                    value={dateLabel(app.reviewedAt)}
                    isArabic={isArabic}
                    colors={colors}
                  />
                ) : null}
                {actualStatus === 'rejected' && app.reviewNotes ? (
                  <View style={[styles.reasonBox, { backgroundColor: colors.accent }]}>
                    <Text
                      style={[
                        styles.reasonLabel,
                        { color: colors.foreground, textAlign, writingDirection },
                      ]}
                    >
                      {isArabic ? 'سبب الرفض / ملاحظات الإدارة' : 'Rejection reason / admin notes'}
                    </Text>
                    <Text
                      style={[
                        styles.reasonText,
                        { color: colors.foreground, textAlign, writingDirection },
                      ]}
                    >
                      {app.reviewNotes}
                    </Text>
                  </View>
                ) : null}
                {applicationIsPharmacist && licenseDoc?.reviewNotes ? (
                  <View style={[styles.reasonBox, { backgroundColor: colors.accent }]}>
                    <Text
                      style={[
                        styles.reasonLabel,
                        { color: colors.foreground, textAlign, writingDirection },
                      ]}
                    >
                      {isArabic ? 'ملاحظات وثيقة الترخيص' : 'License document review note'}
                    </Text>
                    <Text
                      style={[
                        styles.reasonText,
                        { color: colors.foreground, textAlign, writingDirection },
                      ]}
                    >
                      {licenseDoc.reviewNotes}
                    </Text>
                  </View>
                ) : null}
                {app.reviewHistory.length > 0 ? (
                  <View style={styles.historyList}>
                    <Text
                      style={[
                        styles.reasonLabel,
                        { color: colors.foreground, textAlign, writingDirection },
                      ]}
                    >
                      {isArabic ? 'سجل قرارات المراجعة' : 'Review history'}
                    </Text>
                    {app.reviewHistory.map((review, index) => (
                      <View
                        key={`${review.reviewedAt}-${index}`}
                        style={[
                          styles.historyEntry,
                          { backgroundColor: colors.secondary },
                        ]}
                      >
                        <View
                          style={[
                            styles.detailRow,
                            { flexDirection: isArabic ? 'row-reverse' : 'row' },
                          ]}
                        >
                          <Text
                            style={[
                              styles.historyDecision,
                              {
                                color:
                                  review.decision === 'approved'
                                    ? colors.successForeground
                                    : review.decision === 'rejected'
                                      ? colors.destructive
                                      : colors.foreground,
                              },
                            ]}
                          >
                            {review.decision === 'approved'
                              ? isArabic ? 'معتمد' : 'Approved'
                              : review.decision === 'rejected'
                                ? isArabic ? 'مرفوض' : 'Rejected'
                                : isArabic ? 'قيد المراجعة' : 'Pending'}
                          </Text>
                          <Text
                            style={[
                              styles.historyDate,
                              { color: colors.mutedForeground },
                            ]}
                          >
                            {dateLabel(review.reviewedAt)}
                          </Text>
                        </View>
                        <Text
                          style={[
                            styles.reasonText,
                            { color: colors.foreground, textAlign, writingDirection },
                          ]}
                        >
                          {review.reviewNotes}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>

              <View
                style={[
                  styles.nextStepCard,
                  { backgroundColor: colors.accent, borderColor: colors.primary },
                ]}
              >
                <MaterialCommunityIcons
                  name="information-outline"
                  size={20}
                  color={colors.foreground}
                />
                <Text
                  style={[
                    styles.nextStepText,
                    { color: colors.foreground, textAlign, writingDirection },
                  ]}
                >
                  {actualStatus === 'approved'
                    ? isArabic
                      ? 'تم اعتماد الحساب من الإدارة. يمكنك متابعة تصفح المتجر بالأسعار المتاحة لحسابك.'
                      : 'Your account has been approved. Continue browsing with the pricing available to your account.'
                    : actualStatus === 'rejected'
                      ? isArabic
                        ? 'يمكنك تعديل معلومات طلبك وإعادة التقديم. إذا رُفضت وثيقة الترخيص، ارفع نسخة جديدة.'
                        : 'You can update your application and reapply. If the license was rejected, upload a replacement.'
                      : applicationIsPharmacist && !licenseDoc
                        ? isArabic
                          ? 'الخطوة التالية: ارفع وثيقة الترخيص المهني. تبقى الأسعار القياسية متاحة حتى صدور القرار الإداري.'
                          : 'Next: upload your pharmacist license. Standard pricing remains available while you wait.'
                        : applicationIsPharmacist && licenseDoc?.reviewStatus === 'rejected'
                          ? isArabic
                            ? 'ارفع نسخة واضحة جديدة من وثيقة الترخيص لإعادة المراجعة. لن يتغير اعتماد الحساب تلقائيًا.'
                            : 'Upload a clearer license document for review. This does not automatically approve your account.'
                          : applicationIsPharmacist && licenseDoc?.reviewStatus === 'submitted'
                            ? isArabic
                              ? 'تم استلام وثيقة الترخيص وهي قيد التدقيق. تنتظر حالة الحساب قرار الإدارة.'
                              : 'Your license document was received and is under review. The account still needs an admin decision.'
                            : isArabic
                              ? 'طلبك بانتظار مراجعة الإدارة. يمكنك متابعة تصفح المتجر بالأسعار القياسية.'
                              : 'Your application is waiting for review. You can continue browsing the store at standard prices.'}
                </Text>
              </View>

              {actualStatus === 'rejected' ||
              (applicationIsPharmacist && licenseDoc?.reviewStatus === 'rejected') ||
              (applicationIsPharmacist && !licenseDoc) ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() =>
                    router.push({
                      pathname:
                        applicationIsPharmacist && licenseDoc?.reviewStatus === 'rejected'
                          ? '/pharmacist-license-upload'
                          : '/professional-registration',
                      params: { lang: locale },
                    } as never)
                  }
                  style={[styles.primaryButton, { backgroundColor: colors.foreground }]}
                >
                  <Text style={[styles.primaryButtonText, { color: colors.card }]}>
                    {applicationIsPharmacist && (!licenseDoc || licenseDoc.reviewStatus === 'rejected')
                      ? isArabic ? 'رفع وثيقة الترخيص' : 'Upload license document'
                      : isArabic ? 'تحديث طلب التسجيل' : 'Update application'}
                  </Text>
                </Pressable>
              ) : null}
            </>
          ) : (
            <View
              style={[
                styles.emptyTabCard,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <MaterialCommunityIcons
                name="filter-remove-outline"
                size={32}
                color={colors.mutedForeground}
              />
              <Text style={[styles.statusTitle, { color: colors.foreground, textAlign: 'center' }]}>
                {isArabic
                  ? `لا يوجد طلب بحالة «${currentTabLabel}»`
                  : `No application with “${currentTabLabel}” status`}
              </Text>
              <Text style={[styles.description, { color: colors.mutedForeground, textAlign: 'center' }]}>
                {isArabic
                  ? `حالة طلبك الحالية: ${actualStatusLabel}. هذه التبويبات تعرض الحالة فقط ولا تغيّرها.`
                  : `Your actual application status is ${actualStatusLabel}. These tabs filter the view and never change it.`}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={goToCurrentApplication}
                style={[styles.primaryButton, { backgroundColor: colors.foreground }]}
              >
                <Text style={[styles.primaryButtonText, { color: colors.card }]}>
                  {isArabic ? 'العودة إلى حالة طلبي' : 'Return to my current status'}
                </Text>
              </Pressable>
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}

function DetailRow({
  label,
  value,
  isArabic,
  colors,
}: {
  label: string;
  value: string;
  isArabic: boolean;
  colors: ReturnType<typeof useOnboardingColors>;
}) {
  return (
    <View style={[styles.detailRow, { flexDirection: isArabic ? 'row-reverse' : 'row' }]}>
      <Text
        style={[
          styles.detailLabel,
          {
            color: colors.mutedForeground,
            textAlign: isArabic ? 'right' : 'left',
            writingDirection: isArabic ? 'rtl' : 'ltr',
          },
        ]}
      >
        {label}
      </Text>
      <Text
        style={[
          styles.detailValue,
          {
            color: colors.foreground,
            textAlign: isArabic ? 'right' : 'left',
            writingDirection: isArabic ? 'rtl' : 'ltr',
          },
        ]}
      >
        {value}
      </Text>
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
  headerTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 15 },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    gap: 12,
  },
  content: {
    width: '100%',
    maxWidth: 510,
    alignSelf: 'center',
    paddingHorizontal: 18,
    gap: 16,
  },
  contactVerificationCard: {
    width: '100%',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
    gap: 10,
  },
  tabBar: {
    minHeight: 52,
    borderRadius: 28,
    padding: 5,
    gap: 4,
    alignItems: 'center',
  },
  tab: {
    flex: 1,
    minHeight: 40,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  tabText: { fontFamily: 'Cairo_500Medium', fontSize: 12 },
  statusCard: {
    borderRadius: 28,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 22,
    paddingVertical: 28,
    alignItems: 'center',
    gap: 12,
  },
  statusIconCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusBadge: {
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  statusBadgeText: { fontFamily: 'Cairo_600SemiBold', fontSize: 12 },
  statusTitle: { fontFamily: 'Cairo_700Bold', fontSize: 18, lineHeight: 28 },
  description: { fontFamily: 'Cairo_400Regular', fontSize: 13, lineHeight: 21 },
  detailsCard: {
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 18,
    gap: 12,
  },
  detailRow: {
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 14,
  },
  detailLabel: { flex: 1, fontFamily: 'Cairo_400Regular', fontSize: 12 },
  detailValue: {
    flex: 1,
    fontFamily: 'Cairo_600SemiBold',
    fontSize: 12,
  },
  reasonBox: { borderRadius: 14, padding: 12, gap: 4 },
  reasonLabel: { fontFamily: 'Cairo_600SemiBold', fontSize: 11 },
  reasonText: { fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 19 },
  historyList: { gap: 8 },
  historyEntry: { borderRadius: 12, padding: 11, gap: 4 },
  historyDecision: { fontFamily: 'Cairo_600SemiBold', fontSize: 11 },
  historyDate: { fontFamily: 'Cairo_400Regular', fontSize: 10 },
  nextStepCard: {
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  nextStepText: { flex: 1, fontFamily: 'Cairo_500Medium', fontSize: 12, lineHeight: 20 },
  emptyTabCard: {
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 22,
    alignItems: 'center',
    gap: 12,
  },
  primaryButton: {
    minHeight: 48,
    borderRadius: 14,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    marginTop: 4,
  },
  primaryButtonText: { fontFamily: 'Cairo_700Bold', fontSize: 13 },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontFamily: 'ElMessiri_700Bold', fontSize: 16, textAlign: 'center' },
});
