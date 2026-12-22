import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import {
  getListProfessionalApplicationsForReviewQueryKey,
  useGetAccount,
  useListProfessionalApplicationsForReview,
  useReviewPharmacistLicense,
  useReviewProfessionalApplication,
  type AdminProfessionalApplication,
} from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { createElement, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';
import { useAuth } from '@/providers/AuthProvider';

function apiOrigin(): string {
  const configured =
    process.env.EXPO_PUBLIC_API_URL?.trim() ||
    (process.env.EXPO_PUBLIC_DOMAIN
      ? `https://${process.env.EXPO_PUBLIC_DOMAIN}`
      : '');
  return configured.replace(/\/api\/?$/, '').replace(/\/+$/, '');
}

function formatDate(value: string, isArabic: boolean): string {
  const parsed = new Date(value);
  if (!Number.isFinite(parsed.getTime())) return isArabic ? 'غير متوفر' : 'Not available';
  return new Intl.DateTimeFormat(isArabic ? 'ar-SY-u-nu-latn' : 'en', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(parsed);
}

export default function AdminProfessionalApplicationsScreen() {
  const { locale } = useAppPreferences();
  const isArabic = locale === 'ar';
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { accessToken, isSessionReady } = useAuth();
  const authenticated = isSessionReady && Boolean(accessToken);
  const accountQuery = useGetAccount({
    query: { enabled: authenticated, retry: false },
  });
  const isAdmin =
    accountQuery.data?.user.accountType === 'admin' &&
    accountQuery.data.user.status === 'active';
  const applicationsQuery = useListProfessionalApplicationsForReview(
    { status: 'pending' },
    { query: { enabled: authenticated && isAdmin, retry: false } },
  );
  const reviewApplicationMutation = useReviewProfessionalApplication();
  const reviewLicenseMutation = useReviewPharmacistLicense();
  const [notesByUser, setNotesByUser] = useState<Record<string, string>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [preview, setPreview] = useState<{
    documentId: string;
    uri: string;
    mimeType: string;
    filename: string;
  } | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);

  useEffect(
    () => () => {
      if (preview?.uri) URL.revokeObjectURL(preview.uri);
    },
    [preview?.uri],
  );

  const direction = isArabic ? 'row-reverse' : 'row';
  const textAlign = isArabic ? 'right' : 'left';
  const writingDirection = isArabic ? 'rtl' : 'ltr';
  const topInset = Platform.OS === 'web' ? Math.max(insets.top, 67) : insets.top;
  const bottomInset = Platform.OS === 'web' ? Math.max(insets.bottom, 34) : insets.bottom;
  const t = (ar: string, en: string) => (isArabic ? ar : en);

  const openLicensePreview = async (application: AdminProfessionalApplication) => {
    const document = application.licenseDocument;
    if (!document || !accessToken || busyKey) return;
    setPreviewError(null);
    setActionError(null);
    if (Platform.OS !== 'web') {
      setPreviewError(
        t(
          'معاينة وثائق الترخيص متاحة من واجهة الإدارة على الويب فقط.',
          'License document preview is available from the web admin screen only.',
        ),
      );
      return;
    }

    setBusyKey(`preview:${document.id}`);
    try {
      const origin = apiOrigin();
      const response = await fetch(
        `${origin}/api/account/pharmacist-license/${document.id}/download`,
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      if (!response.ok) throw new Error('DOCUMENT_PREVIEW_FAILED');
      const blob = await response.blob();
      const uri = URL.createObjectURL(blob);
      setPreview({
        documentId: document.id,
        uri,
        mimeType: document.mimeType,
        filename: document.originalFilename,
      });
    } catch {
      setPreviewError(
        t(
          'تعذر فتح الوثيقة الخاصة. تحقق من صلاحية الإدارة وحاول مجددًا.',
          'Could not open the private document. Check admin access and retry.',
        ),
      );
    } finally {
      setBusyKey(null);
    }
  };

  const refreshApplications = async () => {
    await Promise.all([
      applicationsQuery.refetch(),
      queryClient.invalidateQueries({
        queryKey: getListProfessionalApplicationsForReviewQueryKey({
          status: 'pending',
        }),
      }),
    ]);
  };

  const decideApplication = async (
    application: AdminProfessionalApplication,
    decision: 'approved' | 'rejected',
  ) => {
    const reviewNotes = notesByUser[application.userId]?.trim() ?? '';
    if (reviewNotes.length < 5 || busyKey) {
      setActionError(
        t(
          'أدخل ملاحظة مراجعة من خمسة أحرف على الأقل.',
          'Enter a review note of at least five characters.',
        ),
      );
      return;
    }
    setBusyKey(`application:${application.userId}`);
    setActionError(null);
    setActionNotice(null);
    try {
      await reviewApplicationMutation.mutateAsync({
        userId: application.userId,
        data: { decision, reviewNotes },
      });
      setActionNotice(
        decision === 'approved'
          ? t('تم اعتماد الحساب المهني.', 'Professional account approved.')
          : t('تم رفض الطلب مع حفظ سبب المراجعة.', 'Application rejected with the review reason saved.'),
      );
      setNotesByUser((previous) => ({ ...previous, [application.userId]: '' }));
      await refreshApplications();
    } catch {
      setActionError(
        t(
          'تعذر حفظ قرار الطلب. تحقق من اكتمال التحقق والوثائق المطلوبة.',
          'Could not save the application decision. Check verification and required documents.',
        ),
      );
    } finally {
      setBusyKey(null);
    }
  };

  const decideLicense = async (
    application: AdminProfessionalApplication,
    decision: 'approved' | 'rejected',
  ) => {
    const document = application.licenseDocument;
    if (!document || busyKey) return;
    if (Platform.OS !== 'web' || preview?.documentId !== document.id) {
      setActionError(t('افتح الوثيقة قبل مراجعتها.', 'Open the document before reviewing it.'));
      return;
    }
    const reviewNotes = notesByUser[application.userId]?.trim() ?? '';
    if (decision === 'rejected' && reviewNotes.length < 5) {
      setActionError(
        t(
          'أدخل سبب رفض من خمسة أحرف على الأقل.',
          'Enter a rejection reason of at least five characters.',
        ),
      );
      return;
    }
    setBusyKey(`license:${document.id}`);
    setActionError(null);
    setActionNotice(null);
    try {
      await reviewLicenseMutation.mutateAsync({
        documentId: document.id,
        data: {
          decision,
          reviewNotes: reviewNotes || (decision === 'approved' ? 'License reviewed.' : undefined),
        },
      });
      setActionNotice(
        decision === 'approved'
          ? t('تم اعتماد وثيقة الترخيص. يلزم اعتماد الحساب بشكل منفصل.', 'License approved. The account still requires a separate approval decision.')
          : t('تم رفض وثيقة الترخيص. يجب على الصيدلي رفع نسخة جديدة.', 'License rejected. The pharmacist must upload a replacement.'),
      );
      await refreshApplications();
    } catch {
      setActionError(
        t(
          'تعذر حفظ قرار الوثيقة. أعد تحميل القائمة وحاول مجددًا.',
          'Could not save the document decision. Refresh the queue and retry.',
        ),
      );
    } finally {
      setBusyKey(null);
    }
  };

  const renderApplication = (application: AdminProfessionalApplication) => {
    const note = notesByUser[application.userId] ?? '';
    const document = application.licenseDocument;
    const licenseApproved = document?.reviewStatus === 'approved';
    const licenseNeedsReview = document?.reviewStatus === 'submitted';
    const applicationBusy = busyKey === `application:${application.userId}`;
    const licenseBusy = document ? busyKey === `license:${document.id}` : false;
    const previewBusy = document ? busyKey === `preview:${document.id}` : false;
    const contactsVerified =
      application.emailVerified && application.phoneVerified;
    const canApprove =
      contactsVerified &&
      (application.accountType === 'merchant' || licenseApproved);

    return (
      <View
        key={application.userId}
        style={[
          styles.applicationCard,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
        testID={`admin-application-${application.userId}`}
      >
        <View style={[styles.cardTitleRow, { flexDirection: direction }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.cardTitle, { color: colors.foreground, textAlign, writingDirection }]}>
              {application.businessName}
            </Text>
            <Text style={[styles.meta, { color: colors.mutedForeground, textAlign, writingDirection }]}>
              {application.accountType === 'pharmacist'
                ? t('صيدلي', 'Pharmacist')
                : t('تاجر', 'Merchant')}
              {' · '}
              {application.city}
            </Text>
          </View>
          <View style={[styles.pendingBadge, { backgroundColor: colors.accent }]}>
            <Text style={[styles.pendingText, { color: colors.foreground }]}>
              {t('قيد المراجعة', 'Pending')}
            </Text>
          </View>
        </View>

        <View style={styles.detailList}>
          <DetailRow label={t('مقدم الطلب', 'Applicant')} value={application.fullName} />
          <DetailRow label={t('البريد', 'Email')} value={application.email} />
          <DetailRow label={t('الهاتف', 'Phone')} value={application.phone} />
          <DetailRow
            label={t('توثيق البريد', 'Email verified')}
            value={application.emailVerified ? t('نعم', 'Yes') : t('لا', 'No')}
          />
          <DetailRow
            label={t('توثيق الهاتف', 'Phone verified')}
            value={application.phoneVerified ? t('نعم', 'Yes') : t('لا', 'No')}
          />
          <DetailRow label={t('العنوان', 'Address')} value={application.detailedAddress} />
          {application.additionalInfo ? (
            <DetailRow label={t('معلومات إضافية', 'Additional information')} value={application.additionalInfo} />
          ) : null}
          <DetailRow
            label={t('تاريخ الإرسال', 'Submitted')}
            value={formatDate(application.submittedAt, isArabic)}
          />
        </View>

        {application.accountType === 'pharmacist' ? (
          <View style={[styles.documentCard, { borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.foreground, textAlign, writingDirection }]}>
              {t('وثيقة ترخيص الصيدلي', 'Pharmacist license document')}
            </Text>
            {!document ? (
              <Text style={[styles.meta, { color: colors.mutedForeground, textAlign, writingDirection }]}>
                {t('لم تُرفع وثيقة بعد.', 'No document has been uploaded yet.')}
              </Text>
            ) : (
              <>
                <Text style={[styles.meta, { color: colors.foreground, textAlign, writingDirection }]}>
                  {document.originalFilename} · {(document.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB
                </Text>
                <Text style={[styles.meta, { color: colors.mutedForeground, textAlign, writingDirection }]}>
                  {document.reviewStatus === 'approved'
                    ? t('الوثيقة معتمدة', 'Document approved')
                    : document.reviewStatus === 'rejected'
                      ? t('الوثيقة مرفوضة', 'Document rejected')
                      : t('الوثيقة بانتظار المراجعة', 'Document awaiting review')}
                </Text>
                {document.reviewNotes ? (
                  <Text style={[styles.meta, { color: colors.destructive, textAlign, writingDirection }]}>
                    {document.reviewNotes}
                  </Text>
                ) : null}
                {licenseNeedsReview ? (
                  <>
                    <Pressable
                      accessibilityRole="button"
                      disabled={Boolean(busyKey)}
                      onPress={() => void openLicensePreview(application)}
                      style={[styles.outlineButton, { borderColor: colors.border, flexDirection: direction }]}
                      testID={`admin-preview-license-${document.id}`}
                    >
                      {previewBusy ? <ActivityIndicator color={colors.primary} /> : null}
                      <Text style={[styles.buttonText, { color: colors.foreground }]}>
                        {t('فتح وثيقة الترخيص للمراجعة', 'Open license for review')}
                      </Text>
                    </Pressable>
                    {Platform.OS !== 'web' ? (
                      <Text style={[styles.meta, { color: colors.mutedForeground, textAlign, writingDirection }]}>
                        {t('يلزم استخدام واجهة الويب لمعاينة الوثيقة قبل اتخاذ القرار.', 'Use the web admin interface to preview the document before deciding.')}
                      </Text>
                    ) : null}
                    {preview?.documentId === document.id ? (
                      <View style={[styles.previewFrame, { borderColor: colors.border }]}>
                        {document.mimeType.startsWith('image/') ? (
                          <Image
                            source={{ uri: preview.uri }}
                            style={styles.imagePreview}
                            contentFit="contain"
                          />
                        ) : (
                          createElement('iframe', {
                            src: preview.uri,
                            title: preview.filename,
                            style: { width: '100%', height: 420, border: 0 },
                          })
                        )}
                      </View>
                    ) : null}
                    <View style={[styles.actionRow, { flexDirection: direction }]}>
                      <ActionButton
                        label={t('اعتماد الوثيقة', 'Approve license')}
                        disabled={Boolean(busyKey) || Platform.OS !== 'web' || preview?.documentId !== document.id}
                        busy={licenseBusy}
                        color={colors.foreground}
                        textColor={colors.card}
                        onPress={() => void decideLicense(application, 'approved')}
                      />
                      <ActionButton
                        label={t('رفض الوثيقة', 'Reject license')}
                        disabled={Boolean(busyKey) || Platform.OS !== 'web' || preview?.documentId !== document.id}
                        busy={licenseBusy}
                        color={colors.destructive}
                        textColor={colors.card}
                        onPress={() => void decideLicense(application, 'rejected')}
                      />
                    </View>
                  </>
                ) : null}
              </>
            )}
          </View>
        ) : null}

        <TextInput
          value={note}
          onChangeText={(value) =>
            setNotesByUser((previous) => ({ ...previous, [application.userId]: value }))
          }
          placeholder={t('ملاحظة المراجعة (5 أحرف على الأقل)', 'Review note (at least 5 characters)')}
          placeholderTextColor={colors.mutedForeground}
          multiline
          maxLength={500}
          style={[
            styles.noteInput,
            {
              borderColor: colors.border,
              backgroundColor: colors.background,
              color: colors.foreground,
              textAlign,
              writingDirection,
            },
          ]}
          testID={`admin-review-note-${application.userId}`}
        />

        {application.accountType === 'pharmacist' && !licenseApproved ? (
          <Text style={[styles.meta, { color: colors.mutedForeground, textAlign, writingDirection }]}>
            {t('لا يمكن اعتماد حساب الصيدلي قبل اعتماد وثيقة الترخيص.', 'A pharmacist account cannot be approved before its license document is approved.')}
          </Text>
        ) : null}
        {!contactsVerified ? (
          <Text style={[styles.meta, { color: colors.mutedForeground, textAlign, writingDirection }]}>
            {t('لا يمكن اعتماد الحساب قبل توثيق البريد الإلكتروني ورقم الهاتف.', 'Account approval is blocked until both email and phone are verified.')}
          </Text>
        ) : null}
        <View style={[styles.actionRow, { flexDirection: direction }]}>
          <ActionButton
            label={t('اعتماد الحساب', 'Approve account')}
            disabled={Boolean(busyKey) || !canApprove || note.trim().length < 5}
            busy={applicationBusy}
            color={colors.foreground}
            textColor={colors.card}
            onPress={() => void decideApplication(application, 'approved')}
          />
          <ActionButton
            label={t('رفض الطلب', 'Reject application')}
            disabled={Boolean(busyKey) || note.trim().length < 5}
            busy={applicationBusy}
            color={colors.destructive}
            textColor={colors.card}
            onPress={() => void decideApplication(application, 'rejected')}
          />
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          {
            borderBottomColor: colors.border,
            paddingTop: topInset,
            flexDirection: direction,
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            router.canGoBack()
              ? router.back()
              : router.replace({ pathname: '/account', params: { lang: locale } } as never)
          }
          style={[styles.backButton, { backgroundColor: colors.card, borderColor: colors.border }]}
          testID="admin-applications-back"
        >
          <MaterialCommunityIcons
            name={isArabic ? 'arrow-right' : 'arrow-left'}
            size={20}
            color={colors.foreground}
          />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>
          {t('طلبات الحسابات المهنية', 'Professional applications')}
        </Text>
        <View style={styles.spacer} />
      </View>

      {!isSessionReady || (authenticated && accountQuery.isLoading) ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : !authenticated ? (
        <StateMessage
          title={t('سجّل الدخول كمسؤول', 'Sign in as an administrator')}
          body={t('تتطلب مراجعة الطلبات صلاحية الإدارة.', 'Application review requires administrator access.')}
          colors={colors}
          actionLabel={t('تسجيل الدخول', 'Sign in')}
          onAction={() =>
            router.push({
              pathname: '/login',
              params: { lang: locale, returnTo: 'admin-professional-applications' },
            } as never)
          }
        />
      ) : accountQuery.isError || !isAdmin ? (
        <StateMessage
          title={t('لا تتوفر صلاحية الإدارة', 'Administrator access required')}
          body={t('هذه الشاشة مخصّصة للمسؤولين النشطين فقط.', 'This screen is limited to active administrators.')}
          colors={colors}
        />
      ) : applicationsQuery.isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : applicationsQuery.isError ? (
        <StateMessage
          title={t('تعذر تحميل الطلبات', 'Could not load applications')}
          body={t('أعد المحاولة أو تحقق من اتصال الإدارة.', 'Retry or check the administrator connection.')}
          colors={colors}
          actionLabel={t('إعادة المحاولة', 'Retry')}
          onAction={() => void applicationsQuery.refetch()}
        />
      ) : (
        <KeyboardAwareScrollViewCompat
          style={{ flex: 1 }}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: bottomInset + 24 },
          ]}
          keyboardShouldPersistTaps="handled"
          bottomOffset={88}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.intro}>
            <Text style={[styles.introTitle, { color: colors.foreground, textAlign, writingDirection }]}>
              {t('مراجعة الطلبات المعلّقة', 'Pending applications')}
            </Text>
            <Text style={[styles.meta, { color: colors.mutedForeground, textAlign, writingDirection }]}>
              {t(
                'تحقق من بيانات النشاط ووثيقة الصيدلي قبل اتخاذ القرار. اعتماد الحساب لا يتم تلقائيًا.',
                'Review business details and the pharmacist license before deciding. Account access is never granted automatically.',
              )}
            </Text>
          </View>

          {actionError ? (
            <Text style={[styles.feedback, { color: colors.destructive, textAlign }]} accessibilityRole="alert">
              {actionError}
            </Text>
          ) : null}
          {actionNotice ? (
            <Text style={[styles.feedback, { color: colors.primary, textAlign }]} accessibilityRole="alert">
              {actionNotice}
            </Text>
          ) : null}
          {previewError ? (
            <Text style={[styles.feedback, { color: colors.destructive, textAlign }]} accessibilityRole="alert">
              {previewError}
            </Text>
          ) : null}

          {(applicationsQuery.data?.applications ?? []).length === 0 ? (
            <View style={[styles.emptyState, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <MaterialCommunityIcons name="clipboard-check-outline" size={34} color={colors.primary} />
              <Text style={[styles.cardTitle, { color: colors.foreground, textAlign }]}>
                {t('لا توجد طلبات مكتملة بانتظار المراجعة', 'No complete applications are waiting for review')}
              </Text>
            </View>
          ) : (
            (applicationsQuery.data?.applications ?? []).map(renderApplication)
          )}
        </KeyboardAwareScrollViewCompat>
      )}
    </View>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  const colors = useOnboardingColors();
  return (
    <View style={styles.detailRow}>
      <Text style={[styles.meta, { color: colors.mutedForeground }]}>{label}</Text>
      <Text style={[styles.detailValue, { color: colors.foreground }]}>{value}</Text>
    </View>
  );
}

function ActionButton({
  label,
  disabled,
  busy,
  color,
  textColor,
  onPress,
}: {
  label: string;
  disabled: boolean;
  busy: boolean;
  color: string;
  textColor: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[styles.actionButton, { backgroundColor: color, opacity: disabled ? 0.55 : 1 }]}
    >
      {busy ? <ActivityIndicator color={textColor} size="small" /> : null}
      <Text style={[styles.buttonText, { color: textColor }]}>{label}</Text>
    </Pressable>
  );
}

function StateMessage({
  title,
  body,
  colors,
  actionLabel,
  onAction,
}: {
  title: string;
  body: string;
  colors: ReturnType<typeof useOnboardingColors>;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.center}>
      <Text style={[styles.cardTitle, { color: colors.foreground, textAlign: 'center' }]}>{title}</Text>
      <Text style={[styles.meta, { color: colors.mutedForeground, textAlign: 'center' }]}>{body}</Text>
      {actionLabel && onAction ? (
        <Pressable
          accessibilityRole="button"
          onPress={onAction}
          style={[styles.primaryButton, { backgroundColor: colors.foreground }]}
        >
          <Text style={[styles.buttonText, { color: colors.card }]}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    minHeight: 60,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spacer: { width: 38, height: 38 },
  headerTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 15 },
  content: {
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
    paddingHorizontal: 18,
    paddingTop: 18,
    gap: 16,
  },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 12 },
  intro: { gap: 5 },
  introTitle: { fontFamily: 'Cairo_700Bold', fontSize: 19 },
  cardTitle: { fontFamily: 'Cairo_700Bold', fontSize: 16 },
  sectionTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 14 },
  meta: { fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 19 },
  detailValue: { flex: 1, fontFamily: 'Cairo_500Medium', fontSize: 12, textAlign: 'right' },
  applicationCard: { borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, padding: 16, gap: 14 },
  cardTitleRow: { alignItems: 'center', gap: 12 },
  pendingBadge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  pendingText: { fontFamily: 'Cairo_600SemiBold', fontSize: 11 },
  detailList: { gap: 8 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 },
  documentCard: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 16, padding: 12, gap: 10 },
  previewFrame: { width: '100%', minHeight: 240, overflow: 'hidden', borderWidth: 1, borderRadius: 12 },
  imagePreview: { width: '100%', height: 420 },
  noteInput: {
    minHeight: 84,
    borderWidth: 1,
    borderRadius: 13,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: 'Cairo_400Regular',
    fontSize: 13,
    textAlignVertical: 'top',
  },
  actionRow: { gap: 10 },
  actionButton: {
    flex: 1,
    minHeight: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 7,
    paddingHorizontal: 10,
  },
  outlineButton: {
    minHeight: 44,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 12,
  },
  primaryButton: {
    minHeight: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  buttonText: { fontFamily: 'Cairo_600SemiBold', fontSize: 12, textAlign: 'center' },
  emptyState: { alignItems: 'center', borderRadius: 20, borderWidth: 1, padding: 24, gap: 10 },
  feedback: { fontFamily: 'Cairo_500Medium', fontSize: 12 },
});
