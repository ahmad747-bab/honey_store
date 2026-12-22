import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  type QuotationDetails,
  type QuotationStatus,
  useAcceptQuotation,
  useGetAccount,
  useGetQuotationDetails,
  useListMyQuotations,
  useRejectQuotation,
  useRequestQuotationModification,
} from '@workspace/api-client-react';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { resolveCatalogImage } from '@/lib/guestHomeCatalog';
import { useAuth } from '@/providers/AuthProvider';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';

const STATUS_ORDER: QuotationStatus[] = [
  'READY_FOR_CUSTOMER',
  'PENDING_REVIEW',
  'ACCEPTED',
  'REVISION_REQUESTED',
  'REJECTED',
  'EXPIRED',
];

function formatSyp(value: string | null | undefined, isArabic: boolean): string {
  if (!value) return '';
  const num = Number(value);
  if (!Number.isFinite(num)) return `${value} ${isArabic ? 'ل.س' : 'SYP'}`;
  const hasDecimals = Math.abs(num - Math.trunc(num)) > 0.001;
  const formatted = num.toLocaleString('en-US', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  });
  return `${formatted} ${isArabic ? 'ل.س' : 'SYP'}`;
}

function formatDate(value: string | null | undefined, isArabic: boolean): string {
  if (!value) return isArabic ? 'غير محدد بعد' : 'Not set yet';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  try {
    return new Intl.DateTimeFormat(isArabic ? 'ar-EG' : 'en-US', {
      year: 'numeric',
      month: 'long',
      day: '2-digit',
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

function statusMeta(status: QuotationStatus, isArabic: boolean) {
  const map: Record<
    QuotationStatus,
    {
      chip: string;
      badge: string;
      headline: string;
      subtext: string;
      bg: string;
      fg: string;
      border: string;
    }
  > = {
    PENDING_REVIEW: {
      chip: isArabic ? 'قيد المراجعة' : 'Pending Review',
      badge: isArabic ? 'قيد المراجعة' : 'Pending Review',
      headline: isArabic
        ? 'طلبك قيد المراجعة الإدارية'
        : 'Quotation is under administrative review',
      subtext: isArabic
        ? 'يقوم فريق عسل إسراء الملكي بمراجعة الكميات وإعداد الأسعار المناسبة.'
        : 'The Esraa Royal Honey team is reviewing quantities and preparing pricing.',
      bg: '#FBF1DA',
      fg: '#6B4226',
      border: '#E9D2A0',
    },
    READY_FOR_CUSTOMER: {
      chip: isArabic ? 'جاهز' : 'Ready',
      badge: isArabic ? 'جاهز للمراجعة' : 'Ready for review',
      headline: isArabic
        ? 'عرض السعر جاهز للمراجعة'
        : 'Quotation is ready for review',
      subtext: isArabic
        ? 'راجع المنتجات والأسعار النهائية ثم اختر قبول العرض أو طلب تعديل أو الرفض.'
        : 'Review the products and final pricing, then accept, request changes, or reject.',
      bg: '#FDF3D7',
      fg: '#9A6310',
      border: '#E9C878',
    },
    ACCEPTED: {
      chip: isArabic ? 'مقبول' : 'Accepted',
      badge: isArabic ? 'مقبول' : 'Accepted',
      headline: isArabic ? 'تم قبول عرض السعر' : 'Quotation accepted',
      subtext: isArabic
        ? 'تم تسجيل موافقتك على هذا العرض. لا يُعد ذلك عملية دفع مكتملة.'
        : 'Your acceptance has been recorded. This does not mark the quotation as paid.',
      bg: '#E3F7E9',
      fg: '#1D6B3B',
      border: '#B4E3C3',
    },
    REVISION_REQUESTED: {
      chip: isArabic ? 'طلب تعديل' : 'Revision Requested',
      badge: isArabic ? 'طلب تعديل' : 'Revision Requested',
      headline: isArabic
        ? 'تم إرسال طلب تعديل العرض'
        : 'Modification request submitted',
      subtext: isArabic
        ? 'تم حفظ ملاحظاتك وإعادة العرض للإدارة مع الاحتفاظ بالأسعار السابقة.'
        : 'Your notes were recorded and sent to management while preserving prior pricing.',
      bg: '#FEF3C7',
      fg: '#92400E',
      border: '#F6D37B',
    },
    REJECTED: {
      chip: isArabic ? 'مرفوض' : 'Rejected',
      badge: isArabic ? 'مرفوض' : 'Rejected',
      headline: isArabic ? 'تم رفض عرض السعر' : 'Quotation rejected',
      subtext: isArabic
        ? 'تم إغلاق هذا العرض بناءً على قرارك.'
        : 'This quotation has been closed based on your decision.',
      bg: '#FDE8E8',
      fg: '#9B2226',
      border: '#F5BDBD',
    },
    EXPIRED: {
      chip: isArabic ? 'منتهي الصلاحية' : 'Expired',
      badge: isArabic ? 'منتهي الصلاحية' : 'Expired',
      headline: isArabic ? 'انتهت صلاحية عرض السعر' : 'Quotation expired',
      subtext: isArabic
        ? 'انتهت مدة صلاحية هذا العرض ولا يمكن قبوله. يمكنك تقديم طلب عرض سعر جديد.'
        : 'This quotation has expired and can no longer be accepted. You can submit a new request.',
      bg: '#EFECE7',
      fg: '#5E534A',
      border: '#D9D2C8',
    },
  };
  return map[status];
}

function errorMessageForAction(error: unknown, isArabic: boolean): string {
  const data =
    error && typeof error === 'object' && 'data' in error ? error.data : null;
  const code =
    data && typeof data === 'object' && 'code' in data ? String(data.code) : '';
  const map: Record<string, [string, string]> = {
    QUOTATION_EXPIRED: [
      'انتهت صلاحية هذا العرض ولا يمكن تنفيذ الإجراء.',
      'This quotation has expired and this action can no longer be performed.',
    ],
    QUOTATION_ALREADY_ACCEPTED: [
      'تم قبول هذا العرض مسبقًا.',
      'This quotation has already been accepted.',
    ],
    QUOTATION_ALREADY_REJECTED: [
      'تم رفض هذا العرض مسبقًا.',
      'This quotation has already been rejected.',
    ],
    QUOTATION_NOT_READY: [
      'لا يمكن تنفيذ هذا الإجراء في الحالة الحالية للعرض.',
      'This action is not available in the current quotation status.',
    ],
    QUOTATION_MODIFICATION_NOT_ALLOWED: [
      'طلب التعديل متاح فقط عندما يكون العرض جاهزًا للمراجعة.',
      'Modification requests are only allowed when the quotation is ready for review.',
    ],
    INVALID_MODIFICATION_MESSAGE: [
      'أدخل وصفًا واضحًا للتعديل المطلوب (5 أحرف على الأقل).',
      'Enter a clear modification message (at least 5 characters).',
    ],
  };
  if (map[code]) return isArabic ? map[code][0] : map[code][1];
  if (data && typeof data === 'object' && 'message' in data) {
    const msg = data.message;
    if (typeof msg === 'string' && msg.trim()) return msg;
  }
  return isArabic
    ? 'تعذر تنفيذ الإجراء. تحقق من الاتصال وحاول مجددًا.'
    : 'Could not complete the action. Check your connection and try again.';
}

export default function QuotationDetailsScreen() {
  const params = useLocalSearchParams<{ id?: string; lang?: string }>();
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { locale } = useAppPreferences();
  const isArabic = locale === 'ar';
  const direction = isArabic ? 'row-reverse' : 'row';
  const writingDirection = isArabic ? 'rtl' : 'ltr';
  const topInset = Platform.OS === 'web' ? 67 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : insets.bottom;
  const cardWidth = Math.min(width - 32, 560);

  const { accessToken, isSessionReady } = useAuth();
  const authenticated = isSessionReady && Boolean(accessToken);

  const accountQuery = useGetAccount({
    query: { enabled: authenticated, retry: false },
  });
  const account = accountQuery.data?.user;
  const canView =
    Boolean(account?.professionalAccess) &&
    (account?.accountType === 'merchant' ||
      account?.accountType === 'pharmacist');

  const routeId = typeof params.id === 'string' && params.id.trim() ? params.id.trim() : null;
  const [selectedId, setSelectedId] = useState<string | null>(routeId);

  const listQuery = useListMyQuotations({
    query: {
      enabled: canView && !routeId,
      retry: false,
    },
  });

  const activeId = useMemo(() => {
    if (routeId) return routeId;
    if (selectedId) return selectedId;
    return listQuery.data?.quotations[0]?.id ?? null;
  }, [routeId, selectedId, listQuery.data?.quotations]);

  const detailQuery = useGetQuotationDetails(activeId ?? '', {
    query: {
      enabled: canView && Boolean(activeId),
      retry: false,
    },
  });

  const acceptMutation = useAcceptQuotation();
  const modifyMutation = useRequestQuotationModification();
  const rejectMutation = useRejectQuotation();

  const [acceptModalOpen, setAcceptModalOpen] = useState(false);
  const [modifyModalOpen, setModifyModalOpen] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [modificationMessage, setModificationMessage] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const quotation: QuotationDetails | null = detailQuery.data?.quotation ?? null;
  const isActionable =
    quotation !== null &&
    quotation.quotationStatus === 'READY_FOR_CUSTOMER' &&
    !quotation.isExpired;
  const actionBusy =
    acceptMutation.isPending ||
    modifyMutation.isPending ||
    rejectMutation.isPending;

  const onBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/home');
  };

  const refreshData = async () => {
    await detailQuery.refetch();
    if (!routeId) {
      await listQuery.refetch();
    }
  };

  const handleConfirmAccept = async () => {
    if (!quotation) return;
    setModalError(null);
    setBanner(null);
    try {
      await acceptMutation.mutateAsync({ id: quotation.id });
      setAcceptModalOpen(false);
      await refreshData();
      setBanner({
        type: 'success',
        text: isArabic
          ? 'تم قبول عرض السعر بنجاح وتحديث حالته إلى مقبول.'
          : 'Quotation accepted successfully and updated to Accepted.',
      });
    } catch (error) {
      setModalError(errorMessageForAction(error, isArabic));
      await refreshData();
    }
  };

  const handleConfirmModification = async () => {
    if (!quotation) return;
    setModalError(null);
    setBanner(null);
    const trimmed = modificationMessage.trim();
    if (trimmed.length < 5) {
      setModalError(
        isArabic
          ? 'يرجى كتابة تفاصيل التعديل المطلوب (5 أحرف على الأقل).'
          : 'Please describe the requested changes (at least 5 characters).',
      );
      return;
    }
    try {
      await modifyMutation.mutateAsync({
        id: quotation.id,
        data: { message: trimmed },
      });
      setModificationMessage('');
      setModifyModalOpen(false);
      await refreshData();
      setBanner({
        type: 'success',
        text: isArabic
          ? 'تم إرسال طلب التعديل بنجاح وحفظه في سجل العرض.'
          : 'Modification request submitted and saved to quotation history.',
      });
    } catch (error) {
      setModalError(errorMessageForAction(error, isArabic));
      await refreshData();
    }
  };

  const handleConfirmReject = async () => {
    if (!quotation) return;
    setModalError(null);
    setBanner(null);
    try {
      await rejectMutation.mutateAsync({
        id: quotation.id,
        data: { reason: rejectionReason.trim() || null },
      });
      setRejectionReason('');
      setRejectModalOpen(false);
      await refreshData();
      setBanner({
        type: 'success',
        text: isArabic
          ? 'تم تسجيل رفض عرض السعر وتحديث حالته إلى مرفوض.'
          : 'Quotation rejection recorded and status updated to Rejected.',
      });
    } catch (error) {
      setModalError(errorMessageForAction(error, isArabic));
      await refreshData();
    }
  };

  const productWeight = (weight: number | null, unit: string) => {
    if (weight === null) return isArabic ? 'الوزن غير محدد' : 'Weight not specified';
    const label =
      isArabic && unit === 'g'
        ? 'جم'
        : isArabic && unit === 'kg'
          ? 'كجم'
          : isArabic && unit === 'ml'
            ? 'مل'
            : unit;
    return `${weight} ${label}`;
  };

  const topBar = (
    <View
      style={[
        styles.header,
        {
          width: cardWidth,
          paddingTop: Math.max(12, topInset > 20 ? 8 : 12),
          borderBottomColor: colors.border,
          flexDirection: direction,
        },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={isArabic ? 'رجوع' : 'Back'}
        onPress={onBack}
        style={[
          styles.backButton,
          { borderColor: colors.border, backgroundColor: colors.card },
        ]}
        testID="quotation-details-back"
      >
        <MaterialCommunityIcons
          name={isArabic ? 'arrow-right' : 'arrow-left'}
          size={20}
          color={colors.foreground}
        />
      </Pressable>
      <View style={styles.headerTitleWrap}>
        <Text
          accessibilityRole="header"
          style={[
            styles.headerTitle,
            { color: colors.foreground, writingDirection },
          ]}
        >
          {isArabic ? 'تفاصيل عرض السعر' : 'Quotation Details'}
        </Text>
        {quotation ? (
          <Text
            style={[
              styles.headerReference,
              { color: colors.mutedForeground },
            ]}
            testID="quotation-details-reference"
          >
            #{quotation.referenceNumber}
          </Text>
        ) : null}
      </View>
      <View style={styles.headerSpacer} />
    </View>
  );

  const renderContent = () => {
    if (!isSessionReady) {
      return (
        <View style={styles.centerState}>
          <ActivityIndicator color={colors.primary} />
          <Text style={[styles.stateText, { color: colors.mutedForeground }]}>
            {isArabic ? 'جارٍ التحقق من الحساب…' : 'Checking account…'}
          </Text>
        </View>
      );
    }

    if (!authenticated) {
      return (
        <View style={styles.centerState}>
          <View style={[styles.stateIcon, { backgroundColor: colors.secondary }]}>
            <MaterialCommunityIcons
              name="account-lock-outline"
              size={28}
              color={colors.foreground}
            />
          </View>
          <Text
            style={[
              styles.stateTitle,
              { color: colors.foreground, writingDirection },
            ]}
          >
            {isArabic
              ? 'سجّل الدخول لعرض تفاصيل عرض السعر'
              : 'Sign in to view quotation details'}
          </Text>
          <Text
            style={[
              styles.stateText,
              { color: colors.mutedForeground, writingDirection },
            ]}
          >
            {isArabic
              ? 'تفاصيل عروض الأسعار متاحة للحسابات المهنية المعتمدة فقط.'
              : 'Quotation details are available to approved professional accounts only.'}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              router.push({
                pathname: '/login',
                params: { lang: locale, returnTo: 'quotation-details' },
              })
            }
            style={[styles.primaryButton, { backgroundColor: colors.foreground }]}
            testID="quotation-details-sign-in"
          >
            <Text style={[styles.primaryButtonText, { color: colors.card }]}>
              {isArabic ? 'تسجيل الدخول' : 'Sign in'}
            </Text>
          </Pressable>
        </View>
      );
    }

    if (accountQuery.isPending) {
      return (
        <View style={styles.centerState}>
          <ActivityIndicator color={colors.primary} />
          <Text style={[styles.stateText, { color: colors.mutedForeground }]}>
            {isArabic ? 'جارٍ تحميل بيانات الحساب…' : 'Loading account…'}
          </Text>
        </View>
      );
    }

    if (accountQuery.isError) {
      return (
        <View style={styles.centerState}>
          <Text style={[styles.stateTitle, { color: colors.foreground }]}>
            {isArabic ? 'تعذر التحقق من الحساب' : 'Could not verify your account'}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => void accountQuery.refetch()}
            style={[styles.secondaryButton, { borderColor: colors.border }]}
          >
            <Text style={[styles.secondaryButtonText, { color: colors.foreground }]}>
              {isArabic ? 'إعادة المحاولة' : 'Retry'}
            </Text>
          </Pressable>
        </View>
      );
    }

    if (!canView) {
      return (
        <View style={styles.centerState}>
          <View style={[styles.stateIcon, { backgroundColor: colors.secondary }]}>
            <MaterialCommunityIcons
              name="shield-lock-outline"
              size={28}
              color={colors.foreground}
            />
          </View>
          <Text
            style={[
              styles.stateTitle,
              { color: colors.foreground, writingDirection },
            ]}
          >
            {account?.accountType === 'merchant' ||
            account?.accountType === 'pharmacist'
              ? isArabic
                ? 'حسابك المهني غير معتمد بعد'
                : 'Your professional account is not approved yet'
              : isArabic
                ? 'الميزة مخصصة للتجار والصيادلة المعتمدين'
                : 'This feature is for approved merchants and pharmacists'}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              router.push(
                account?.accountType === 'merchant' ||
                  account?.accountType === 'pharmacist'
                  ? '/account-verification-status'
                  : '/professional-registration',
              )
            }
            style={[styles.secondaryButton, { borderColor: colors.border }]}
          >
            <Text style={[styles.secondaryButtonText, { color: colors.foreground }]}>
              {account?.accountType === 'merchant' ||
              account?.accountType === 'pharmacist'
                ? isArabic
                  ? 'عرض حالة الاعتماد'
                  : 'View verification status'
                : isArabic
                  ? 'التسجيل المهني'
                  : 'Professional registration'}
            </Text>
          </Pressable>
        </View>
      );
    }

    if (!routeId && listQuery.isPending) {
      return (
        <View style={styles.centerState}>
          <ActivityIndicator color={colors.primary} />
          <Text style={[styles.stateText, { color: colors.mutedForeground }]}>
            {isArabic ? 'جارٍ تحميل عروض الأسعار…' : 'Loading quotations…'}
          </Text>
        </View>
      );
    }

    if (!routeId && listQuery.isError) {
      return (
        <View style={styles.centerState}>
          <Text style={[styles.stateTitle, { color: colors.foreground }]}>
            {isArabic ? 'تعذر تحميل عروض الأسعار' : 'Could not load quotations'}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => void listQuery.refetch()}
            style={[styles.secondaryButton, { borderColor: colors.border }]}
          >
            <Text style={[styles.secondaryButtonText, { color: colors.foreground }]}>
              {isArabic ? 'إعادة المحاولة' : 'Retry'}
            </Text>
          </Pressable>
        </View>
      );
    }

    if (!activeId) {
      return (
        <View style={styles.centerState}>
          <View style={[styles.stateIcon, { backgroundColor: colors.secondary }]}>
            <MaterialCommunityIcons
              name="file-document-outline"
              size={28}
              color={colors.foreground}
            />
          </View>
          <Text
            style={[
              styles.stateTitle,
              { color: colors.foreground, writingDirection },
            ]}
          >
            {isArabic ? 'لا توجد عروض أسعار بعد' : 'No quotations yet'}
          </Text>
          <Text
            style={[
              styles.stateText,
              { color: colors.mutedForeground, writingDirection },
            ]}
          >
            {isArabic
              ? 'قدّم طلب عرض سعر جديد لكميات الجملة وسيظهر هنا لمتابعته واتخاذ قرارك.'
              : 'Submit a wholesale quotation request and it will appear here for review.'}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/quotation-request')}
            style={[styles.primaryButton, { backgroundColor: colors.foreground }]}
            testID="quotation-details-create-new"
          >
            <Text style={[styles.primaryButtonText, { color: colors.card }]}>
              {isArabic ? 'طلب عرض سعر جديد' : 'Request a quotation'}
            </Text>
          </Pressable>
        </View>
      );
    }

    if (detailQuery.isPending) {
      return (
        <View style={styles.centerState}>
          <ActivityIndicator color={colors.primary} />
          <Text style={[styles.stateText, { color: colors.mutedForeground }]}>
            {isArabic ? 'جارٍ تحميل تفاصيل العرض…' : 'Loading quotation details…'}
          </Text>
        </View>
      );
    }

    if (detailQuery.isError || !quotation) {
      const statusCode =
        detailQuery.error &&
        typeof detailQuery.error === 'object' &&
        'status' in detailQuery.error
          ? Number(detailQuery.error.status)
          : 0;
      const notFound = statusCode === 404;
      return (
        <View style={styles.centerState}>
          <View style={[styles.stateIcon, { backgroundColor: colors.secondary }]}>
            <MaterialCommunityIcons
              name={notFound ? 'file-search-outline' : 'wifi-off'}
              size={28}
              color={colors.foreground}
            />
          </View>
          <Text style={[styles.stateTitle, { color: colors.foreground }]}>
            {notFound
              ? isArabic
                ? 'عرض السعر غير موجود'
                : 'Quotation not found'
              : isArabic
                ? 'تعذر تحميل تفاصيل العرض'
                : 'Could not load quotation details'}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              notFound ? router.replace('/quotation-request') : void detailQuery.refetch()
            }
            style={[styles.secondaryButton, { borderColor: colors.border }]}
          >
            <Text style={[styles.secondaryButtonText, { color: colors.foreground }]}>
              {notFound
                ? isArabic
                  ? 'طلب عرض سعر جديد'
                  : 'Request a quotation'
                : isArabic
                  ? 'إعادة المحاولة'
                  : 'Retry'}
            </Text>
          </Pressable>
        </View>
      );
    }

    const currentMeta = statusMeta(quotation.quotationStatus, isArabic);
    const listItems = listQuery.data?.quotations ?? [];
    const accountTypeText =
      quotation.professionalAccountType === 'merchant'
        ? isArabic
          ? 'تاجر (جملة)'
          : 'Merchant (Wholesale)'
        : isArabic
          ? 'صيدلي / صيدلية'
          : 'Pharmacist / Pharmacy';

    return (
      <>
        {!routeId && listItems.length > 1 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[
              styles.switcherRow,
              { flexDirection: direction },
            ]}
          >
            {listItems.map((entry) => {
              const active = entry.id === quotation.id;
              return (
                <Pressable
                  key={entry.id}
                  accessibilityRole="button"
                  onPress={() => {
                    setSelectedId(entry.id);
                    setBanner(null);
                  }}
                  style={[
                    styles.switcherPill,
                    {
                      backgroundColor: active ? colors.primary : colors.card,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.switcherPillText,
                      { color: active ? colors.card : colors.foreground },
                    ]}
                  >
                    #{entry.referenceNumber}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        {/* Status pills strip — read-only indicator showing only the actual backend status as active */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[
            styles.statusStrip,
            { flexDirection: direction },
          ]}
          testID="quotation-status-strip"
        >
          {STATUS_ORDER.map((statusKey) => {
            const active = statusKey === quotation.quotationStatus;
            const meta = statusMeta(statusKey, isArabic);
            return (
              <View
                key={statusKey}
                style={[
                  styles.statusChip,
                  {
                    backgroundColor: active ? colors.foreground : colors.card,
                    borderColor: active ? colors.foreground : colors.border,
                  },
                ]}
                testID={active ? `quotation-status-active-${statusKey}` : undefined}
              >
                <Text
                  style={[
                    styles.statusChipText,
                    { color: active ? colors.card : colors.mutedForeground },
                  ]}
                >
                  {meta.chip}
                </Text>
              </View>
            );
          })}
        </ScrollView>

        {banner ? (
          <View
            style={[
              styles.banner,
              {
                backgroundColor:
                  banner.type === 'success' ? colors.success : colors.destructive,
                borderColor: colors.border,
                flexDirection: direction,
              },
            ]}
            testID="quotation-action-banner"
          >
            <MaterialCommunityIcons
              name={
                banner.type === 'success'
                  ? 'check-circle-outline'
                  : 'alert-circle-outline'
              }
              size={20}
              color={
                banner.type === 'success'
                  ? colors.successForeground
                  : colors.destructiveForeground
              }
            />
            <Text
              style={[
                styles.bannerText,
                {
                  color:
                    banner.type === 'success'
                      ? colors.successForeground
                      : colors.destructiveForeground,
                  textAlign: isArabic ? 'right' : 'left',
                  writingDirection,
                },
              ]}
            >
              {banner.text}
            </Text>
          </View>
        ) : null}

        {/* Quotation Status Summary Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <View style={[styles.statusSummaryRow, { flexDirection: direction }]}>
            <View
              style={[
                styles.statusSummaryTextWrap,
                { alignItems: isArabic ? 'flex-end' : 'flex-start' },
              ]}
            >
              <Text
                style={[
                  styles.smallMutedLabel,
                  { color: colors.mutedForeground, writingDirection },
                ]}
              >
                {isArabic ? 'حالة عرض السعر' : 'Quotation status'}
              </Text>
              <Text
                style={[
                  styles.statusHeadline,
                  {
                    color: colors.foreground,
                    textAlign: isArabic ? 'right' : 'left',
                    writingDirection,
                  },
                ]}
                testID="quotation-status-headline"
              >
                {currentMeta.headline}
              </Text>
            </View>
            <View
              style={[
                styles.statusBadge,
                {
                  backgroundColor: currentMeta.bg,
                  borderColor: currentMeta.border,
                },
              ]}
            >
              <Text style={[styles.statusBadgeText, { color: currentMeta.fg }]}>
                {currentMeta.badge}
              </Text>
            </View>
          </View>
          <Text
            style={[
              styles.statusSubtext,
              {
                color: colors.mutedForeground,
                textAlign: isArabic ? 'right' : 'left',
                writingDirection,
              },
            ]}
          >
            {currentMeta.subtext}
          </Text>
        </View>

        {/* Quotation Information Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Text
            style={[
              styles.sectionTitle,
              {
                color: colors.foreground,
                textAlign: isArabic ? 'right' : 'left',
                writingDirection,
              },
            ]}
          >
            {isArabic ? 'معلومات العرض' : 'Quotation information'}
          </Text>
          <View style={[styles.infoRow, { flexDirection: direction }]}>
            <Text style={[styles.infoLabel, { color: colors.mutedForeground }]}>
              {isArabic ? 'رقم عرض السعر' : 'Quotation reference'}
            </Text>
            <Text style={[styles.infoValue, { color: colors.foreground }]}>
              #{quotation.referenceNumber}
            </Text>
          </View>
          <View style={[styles.infoRow, { flexDirection: direction }]}>
            <Text style={[styles.infoLabel, { color: colors.mutedForeground }]}>
              {isArabic ? 'تاريخ التقديم' : 'Submission date'}
            </Text>
            <Text style={[styles.infoValue, { color: colors.foreground }]}>
              {formatDate(quotation.createdAt, isArabic)}
            </Text>
          </View>
          <View style={[styles.infoRow, { flexDirection: direction }]}>
            <Text style={[styles.infoLabel, { color: colors.mutedForeground }]}>
              {isArabic ? 'تاريخ الانتهاء' : 'Expiration date'}
            </Text>
            <Text
              style={[
                styles.infoValue,
                {
                  color: quotation.isExpired
                    ? colors.destructive
                    : colors.foreground,
                },
              ]}
            >
              {formatDate(quotation.expiresAt, isArabic)}
            </Text>
          </View>
          <View style={[styles.infoRow, { flexDirection: direction }]}>
            <Text style={[styles.infoLabel, { color: colors.mutedForeground }]}>
              {isArabic ? 'نوع الحساب المهني' : 'Professional account type'}
            </Text>
            <Text style={[styles.infoValue, { color: colors.foreground }]}>
              {accountTypeText}
            </Text>
          </View>
          <View style={[styles.infoRow, { flexDirection: direction }]}>
            <Text style={[styles.infoLabel, { color: colors.mutedForeground }]}>
              {isArabic ? 'مدينة التوصيل' : 'Delivery city'}
            </Text>
            <Text style={[styles.infoValue, { color: colors.foreground }]}>
              {isArabic
                ? quotation.deliveryCityNameAr
                : quotation.deliveryCityNameEn}
            </Text>
          </View>
        </View>

        {/* Product Details Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Text
            style={[
              styles.sectionTitle,
              {
                color: colors.foreground,
                textAlign: isArabic ? 'right' : 'left',
                writingDirection,
              },
            ]}
          >
            {isArabic ? 'تفاصيل المنتجات' : 'Product details'}
          </Text>
          {quotation.items.map((item, idx) => {
            const image = resolveCatalogImage(item.primaryImageRef);
            const qtyLabel =
              item.approvedQuantity !== null &&
              item.approvedQuantity !== item.requestedQuantity
                ? isArabic
                  ? `المطلوبة: ${item.requestedQuantity} • المعتمدة: ${item.approvedQuantity}`
                  : `Requested: ${item.requestedQuantity} • Approved: ${item.approvedQuantity}`
                : isArabic
                  ? `الكمية: ${item.approvedQuantity ?? item.requestedQuantity}`
                  : `Qty: ${item.approvedQuantity ?? item.requestedQuantity}`;
            const unitLabel = item.unitPriceSyp
              ? isArabic
                ? ` • الوحدة: ${formatSyp(item.unitPriceSyp, true)}`
                : ` • Unit: ${formatSyp(item.unitPriceSyp, false)}`
              : '';
            return (
              <View
                key={item.id}
                style={[
                  styles.productRow,
                  {
                    flexDirection: direction,
                    borderTopWidth: idx === 0 ? 0 : StyleSheet.hairlineWidth,
                    borderTopColor: colors.border,
                    paddingTop: idx === 0 ? 0 : 12,
                  },
                ]}
              >
                {image ? (
                  <Image
                    source={image}
                    resizeMode="cover"
                    style={styles.productImage}
                  />
                ) : (
                  <View
                    style={[
                      styles.productImage,
                      styles.imageFallback,
                      { backgroundColor: colors.secondary },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="hexagon-outline"
                      size={24}
                      color={colors.mutedForeground}
                    />
                  </View>
                )}
                <View
                  style={[
                    styles.productCopy,
                    { alignItems: isArabic ? 'flex-end' : 'flex-start' },
                  ]}
                >
                  <Text
                    style={[
                      styles.productTitle,
                      {
                        color: colors.foreground,
                        textAlign: isArabic ? 'right' : 'left',
                        writingDirection,
                      },
                    ]}
                  >
                    {`${isArabic ? item.nameAr : item.nameEn} (${productWeight(item.weight, item.weightUnit)})`}
                  </Text>
                  <Text
                    style={[
                      styles.productMeta,
                      {
                        color: colors.mutedForeground,
                        textAlign: isArabic ? 'right' : 'left',
                        writingDirection,
                      },
                    ]}
                  >
                    {`${qtyLabel}${unitLabel}`}
                  </Text>
                </View>
                <View style={styles.lineTotalWrap}>
                  <Text
                    style={[
                      styles.lineTotal,
                      {
                        color: item.lineTotalSyp
                          ? colors.foreground
                          : colors.mutedForeground,
                      },
                    ]}
                  >
                    {item.lineTotalSyp
                      ? formatSyp(item.lineTotalSyp, isArabic)
                      : isArabic
                        ? 'قيد التسعير'
                        : 'Pending'}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>

        {/* Financial Summary Card (Second Stitch Image) */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
          testID="quotation-financial-summary"
        >
          <Text
            style={[
              styles.sectionTitle,
              {
                color: colors.foreground,
                textAlign: isArabic ? 'right' : 'left',
                writingDirection,
              },
            ]}
          >
            {isArabic ? 'الملخص المالي' : 'Financial summary'}
          </Text>
          {quotation.financialSummary.isPriced ? (
            <>
              <View style={[styles.infoRow, { flexDirection: direction }]}>
                <Text style={[styles.infoLabel, { color: colors.mutedForeground }]}>
                  {isArabic ? 'المجموع الفرعي' : 'Products subtotal'}
                </Text>
                <Text style={[styles.moneyValue, { color: colors.foreground }]}>
                  {formatSyp(quotation.financialSummary.subtotalSyp, isArabic)}
                </Text>
              </View>
              {quotation.financialSummary.discountSyp !== null ? (
                <View style={[styles.infoRow, { flexDirection: direction }]}>
                  <Text style={[styles.infoLabel, { color: colors.mutedForeground }]}>
                    {isArabic ? 'الخصم' : 'Discount'}
                  </Text>
                  <Text style={[styles.moneyValue, { color: '#1D6B3B' }]}>
                    {formatSyp(quotation.financialSummary.discountSyp, isArabic)}
                  </Text>
                </View>
              ) : null}
              {quotation.financialSummary.deliveryFeeSyp !== null ? (
                <View style={[styles.infoRow, { flexDirection: direction }]}>
                  <Text style={[styles.infoLabel, { color: colors.mutedForeground }]}>
                    {isArabic ? 'تكلفة التوصيل' : 'Delivery fee'}
                  </Text>
                  <Text style={[styles.moneyValue, { color: colors.foreground }]}>
                    {formatSyp(quotation.financialSummary.deliveryFeeSyp, isArabic)}
                  </Text>
                </View>
              ) : null}
              {quotation.financialSummary.additionalChargesSyp !== null ? (
                <View style={[styles.infoRow, { flexDirection: direction }]}>
                  <Text style={[styles.infoLabel, { color: colors.mutedForeground }]}>
                    {isArabic ? 'رسوم إضافية' : 'Additional charges'}
                  </Text>
                  <Text style={[styles.moneyValue, { color: colors.foreground }]}>
                    {formatSyp(
                      quotation.financialSummary.additionalChargesSyp,
                      isArabic,
                    )}
                  </Text>
                </View>
              ) : null}
              <View
                style={[styles.divider, { backgroundColor: colors.border }]}
              />
              <View
                style={[
                  styles.totalHighlight,
                  {
                    flexDirection: direction,
                    backgroundColor: colors.secondary,
                  },
                ]}
              >
                <Text style={[styles.totalLabel, { color: colors.foreground }]}>
                  {isArabic ? 'إجمالي عرض السعر' : 'Quotation total'}
                </Text>
                <Text
                  style={[styles.totalAmount, { color: colors.foreground }]}
                  testID="quotation-total-amount"
                >
                  {formatSyp(quotation.financialSummary.totalSyp, isArabic)}
                </Text>
              </View>
            </>
          ) : (
            <Text
              style={[
                styles.unpricedNote,
                {
                  color: colors.mutedForeground,
                  textAlign: isArabic ? 'right' : 'left',
                  writingDirection,
                },
              ]}
            >
              {isArabic
                ? 'لم يتم اعتماد الأسعار النهائية بعد. سيظهر الملخص المالي المؤكد بالليرة السورية (ل.س) فور إعداد العرض من إدارة عسل إسراء الملكي.'
                : 'Final pricing has not been confirmed yet. Confirmed amounts in SYP will appear once Esraa Royal Honey prepares the quotation.'}
            </Text>
          )}
        </View>

        {/* HoneyFlow Response & Notes Card (Second Stitch Image) */}
        {quotation.adminNotes ? (
          <View
            style={[
              styles.notesCard,
              { backgroundColor: colors.muted, borderColor: colors.border },
            ]}
          >
            <Text
              style={[
                styles.sectionTitle,
                {
                  color: colors.foreground,
                  textAlign: isArabic ? 'right' : 'left',
                  writingDirection,
                },
              ]}
            >
              {isArabic ? 'رد وملاحظات عسل إسراء الملكي' : 'Esraa Royal Honey response & notes'}
            </Text>
            <Text
              style={[
                styles.notesBody,
                {
                  color: colors.mutedForeground,
                  textAlign: isArabic ? 'right' : 'left',
                  writingDirection,
                },
              ]}
            >
              {quotation.adminNotes}
            </Text>
          </View>
        ) : null}

        {/* Customer Modification Requests History */}
        {quotation.modificationRequests.length > 0 ? (
          <View
            style={[
              styles.card,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text
              style={[
                styles.sectionTitle,
                {
                  color: colors.foreground,
                  textAlign: isArabic ? 'right' : 'left',
                  writingDirection,
                },
              ]}
            >
              {isArabic ? 'طلبات التعديل المقدّمة' : 'Submitted modification requests'}
            </Text>
            {quotation.modificationRequests.map((req) => (
              <View
                key={req.id}
                style={[
                  styles.historyItem,
                  { borderColor: colors.border, backgroundColor: colors.background },
                ]}
              >
                <Text
                  style={[
                    styles.historyMessage,
                    {
                      color: colors.foreground,
                      textAlign: isArabic ? 'right' : 'left',
                      writingDirection,
                    },
                  ]}
                >
                  {req.message}
                </Text>
                <Text
                  style={[
                    styles.historyDate,
                    {
                      color: colors.mutedForeground,
                      textAlign: isArabic ? 'right' : 'left',
                    },
                  ]}
                >
                  {formatDate(req.createdAt, isArabic)}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        {/* Rejection Reason Card */}
        {quotation.quotationStatus === 'REJECTED' && quotation.rejectionReason ? (
          <View
            style={[
              styles.notesCard,
              { backgroundColor: '#FDE8E8', borderColor: '#F5BDBD' },
            ]}
          >
            <Text
              style={[
                styles.sectionTitle,
                {
                  color: '#9B2226',
                  textAlign: isArabic ? 'right' : 'left',
                  writingDirection,
                },
              ]}
            >
              {isArabic ? 'سبب الرفض المسجّل' : 'Recorded rejection reason'}
            </Text>
            <Text
              style={[
                styles.notesBody,
                {
                  color: '#7F1D1D',
                  textAlign: isArabic ? 'right' : 'left',
                  writingDirection,
                },
              ]}
            >
              {quotation.rejectionReason}
            </Text>
          </View>
        ) : null}

        {/* Status Timeline */}
        {quotation.statusHistory.length > 0 ? (
          <View
            style={[
              styles.card,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text
              style={[
                styles.sectionTitle,
                {
                  color: colors.foreground,
                  textAlign: isArabic ? 'right' : 'left',
                  writingDirection,
                },
              ]}
            >
              {isArabic ? 'سجل حالة العرض' : 'Status history'}
            </Text>
            {quotation.statusHistory.map((entry) => {
              const meta = statusMeta(entry.toStatus, isArabic);
              return (
                <View
                  key={entry.id}
                  style={[styles.timelineRow, { flexDirection: direction }]}
                >
                  <View
                    style={[
                      styles.timelineDot,
                      { backgroundColor: colors.primary },
                    ]}
                  />
                  <View
                    style={[
                      styles.timelineCopy,
                      { alignItems: isArabic ? 'flex-end' : 'flex-start' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.timelineStatus,
                        { color: colors.foreground, writingDirection },
                      ]}
                    >
                      {meta.badge}
                    </Text>
                    <Text
                      style={[
                        styles.historyDate,
                        { color: colors.mutedForeground },
                      ]}
                    >
                      {formatDate(entry.createdAt, isArabic)}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        ) : null}

        {/* Customer Decision Actions (Second Stitch Image) */}
        {isActionable ? (
          <View style={styles.actionsBlock} testID="quotation-decision-actions">
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: actionBusy }}
              disabled={actionBusy}
              onPress={() => {
                setModalError(null);
                setAcceptModalOpen(true);
              }}
              style={[
                styles.primaryButton,
                {
                  backgroundColor: colors.foreground,
                  opacity: actionBusy ? 0.65 : 1,
                },
              ]}
              testID="quotation-accept-button"
            >
              <Text style={[styles.primaryButtonText, { color: colors.card }]}>
                {isArabic ? 'قبول العرض' : 'Accept quotation'}
              </Text>
            </Pressable>
            <View style={[styles.secondaryActionsRow, { flexDirection: direction }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: actionBusy }}
                disabled={actionBusy}
                onPress={() => {
                  setModalError(null);
                  setModifyModalOpen(true);
                }}
                style={[
                  styles.secondaryActionButton,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    opacity: actionBusy ? 0.65 : 1,
                  },
                ]}
                testID="quotation-modify-button"
              >
                <Text
                  style={[
                    styles.secondaryActionText,
                    { color: colors.foreground },
                  ]}
                >
                  {isArabic ? 'طلب تعديل العرض' : 'Request modification'}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: actionBusy }}
                disabled={actionBusy}
                onPress={() => {
                  setModalError(null);
                  setRejectModalOpen(true);
                }}
                style={[
                  styles.secondaryActionButton,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    opacity: actionBusy ? 0.65 : 1,
                  },
                ]}
                testID="quotation-reject-button"
              >
                <Text style={[styles.secondaryActionText, { color: '#A32626' }]}>
                  {isArabic ? 'رفض العرض' : 'Reject quotation'}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </>
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <StatusBar
        barStyle={
          colors.background === '#211912' ? 'light-content' : 'dark-content'
        }
      />
      {topBar}
      <KeyboardAwareScrollViewCompat
        contentContainerStyle={[
          styles.scrollContent,
          { width: cardWidth, paddingBottom: Math.max(bottomInset, 28) },
        ]}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        style={styles.scroll}
        testID="quotation-details-scroll"
      >
        {renderContent()}
      </KeyboardAwareScrollViewCompat>

      {/* Accept Confirmation Modal */}
      <Modal
        animationType="fade"
        onRequestClose={() => setAcceptModalOpen(false)}
        transparent
        visible={acceptModalOpen}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                width: cardWidth,
              },
            ]}
          >
            <Text
              style={[
                styles.modalTitle,
                {
                  color: colors.foreground,
                  textAlign: isArabic ? 'right' : 'left',
                  writingDirection,
                },
              ]}
            >
              {isArabic ? 'تأكيد قبول عرض السعر' : 'Confirm quotation acceptance'}
            </Text>
            <Text
              style={[
                styles.modalBody,
                {
                  color: colors.mutedForeground,
                  textAlign: isArabic ? 'right' : 'left',
                  writingDirection,
                },
              ]}
            >
              {isArabic
                ? 'هل تؤكد قبول عرض السعر بالكميات والأسعار المعروضة؟ سيتم حفظ قبولك رسميًا دون اعتبار العرض مدفوعًا.'
                : 'Do you confirm accepting this quotation with the shown quantities and prices? Your acceptance will be recorded without marking it as paid.'}
            </Text>
            {modalError ? (
              <Text style={[styles.modalError, { color: colors.destructive }]}>
                {modalError}
              </Text>
            ) : null}
            <View style={[styles.modalButtons, { flexDirection: direction }]}>
              <Pressable
                accessibilityRole="button"
                disabled={acceptMutation.isPending}
                onPress={() => void handleConfirmAccept()}
                style={[
                  styles.modalPrimaryBtn,
                  { backgroundColor: colors.foreground },
                ]}
                testID="quotation-confirm-accept"
              >
                {acceptMutation.isPending ? (
                  <ActivityIndicator color={colors.card} size="small" />
                ) : (
                  <Text style={[styles.primaryButtonText, { color: colors.card }]}>
                    {isArabic ? 'تأكيد القبول' : 'Confirm accept'}
                  </Text>
                )}
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={acceptMutation.isPending}
                onPress={() => setAcceptModalOpen(false)}
                style={[styles.modalSecondaryBtn, { borderColor: colors.border }]}
              >
                <Text
                  style={[styles.secondaryButtonText, { color: colors.foreground }]}
                >
                  {isArabic ? 'إلغاء' : 'Cancel'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modification Request Modal */}
      <Modal
        animationType="fade"
        onRequestClose={() => setModifyModalOpen(false)}
        transparent
        visible={modifyModalOpen}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                width: cardWidth,
              },
            ]}
          >
            <Text
              style={[
                styles.modalTitle,
                {
                  color: colors.foreground,
                  textAlign: isArabic ? 'right' : 'left',
                  writingDirection,
                },
              ]}
            >
              {isArabic ? 'طلب تعديل عرض السعر' : 'Request quotation modification'}
            </Text>
            <Text
              style={[
                styles.modalBody,
                {
                  color: colors.mutedForeground,
                  textAlign: isArabic ? 'right' : 'left',
                  writingDirection,
                },
              ]}
            >
              {isArabic
                ? 'وضّح التعديلات المطلوبة على الكميات أو التوصيل أو شروط التوريد.'
                : 'Describe the changes you need to quantities, delivery, or supply terms.'}
            </Text>
            <TextInput
              accessibilityLabel={
                isArabic ? 'تفاصيل التعديل المطلوب' : 'Requested modification details'
              }
              maxLength={1000}
              multiline
              onChangeText={(value) => {
                setModificationMessage(value);
                setModalError(null);
              }}
              placeholder={
                isArabic
                  ? 'مثال: نرغب برفع كمية عسل السدر إلى 20 عبوة…'
                  : 'Example: Please increase Sidr honey quantity to 20 jars…'
              }
              placeholderTextColor={colors.mutedForeground}
              style={[
                styles.modalInput,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.input,
                  color: colors.foreground,
                  textAlign: isArabic ? 'right' : 'left',
                  writingDirection,
                },
              ]}
              testID="quotation-modification-input"
              value={modificationMessage}
            />
            {modalError ? (
              <Text style={[styles.modalError, { color: colors.destructive }]}>
                {modalError}
              </Text>
            ) : null}
            <View style={[styles.modalButtons, { flexDirection: direction }]}>
              <Pressable
                accessibilityRole="button"
                disabled={modifyMutation.isPending}
                onPress={() => void handleConfirmModification()}
                style={[
                  styles.modalPrimaryBtn,
                  { backgroundColor: colors.foreground },
                ]}
                testID="quotation-confirm-modify"
              >
                {modifyMutation.isPending ? (
                  <ActivityIndicator color={colors.card} size="small" />
                ) : (
                  <Text style={[styles.primaryButtonText, { color: colors.card }]}>
                    {isArabic ? 'إرسال طلب التعديل' : 'Submit request'}
                  </Text>
                )}
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={modifyMutation.isPending}
                onPress={() => setModifyModalOpen(false)}
                style={[styles.modalSecondaryBtn, { borderColor: colors.border }]}
              >
                <Text
                  style={[styles.secondaryButtonText, { color: colors.foreground }]}
                >
                  {isArabic ? 'إلغاء' : 'Cancel'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Reject Confirmation Modal */}
      <Modal
        animationType="fade"
        onRequestClose={() => setRejectModalOpen(false)}
        transparent
        visible={rejectModalOpen}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                width: cardWidth,
              },
            ]}
          >
            <Text
              style={[
                styles.modalTitle,
                {
                  color: '#A32626',
                  textAlign: isArabic ? 'right' : 'left',
                  writingDirection,
                },
              ]}
            >
              {isArabic ? 'تأكيد رفض عرض السعر' : 'Confirm quotation rejection'}
            </Text>
            <Text
              style={[
                styles.modalBody,
                {
                  color: colors.mutedForeground,
                  textAlign: isArabic ? 'right' : 'left',
                  writingDirection,
                },
              ]}
            >
              {isArabic
                ? 'رفض العرض إجراء نهائي يغلق هذا العرض ولا يمكن التراجع عنه لاحقًا. يمكنك إضافة سبب الرفض (اختياري).'
                : 'Rejecting this quotation is a final action and closes this offer permanently. You may include an optional reason.'}
            </Text>
            <TextInput
              accessibilityLabel={
                isArabic ? 'سبب الرفض (اختياري)' : 'Rejection reason (optional)'
              }
              maxLength={500}
              multiline
              onChangeText={(value) => {
                setRejectionReason(value);
                setModalError(null);
              }}
              placeholder={
                isArabic
                  ? 'سبب الرفض (اختياري)…'
                  : 'Reason for rejection (optional)…'
              }
              placeholderTextColor={colors.mutedForeground}
              style={[
                styles.modalInput,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.input,
                  color: colors.foreground,
                  textAlign: isArabic ? 'right' : 'left',
                  writingDirection,
                },
              ]}
              testID="quotation-rejection-input"
              value={rejectionReason}
            />
            {modalError ? (
              <Text style={[styles.modalError, { color: colors.destructive }]}>
                {modalError}
              </Text>
            ) : null}
            <View style={[styles.modalButtons, { flexDirection: direction }]}>
              <Pressable
                accessibilityRole="button"
                disabled={rejectMutation.isPending}
                onPress={() => void handleConfirmReject()}
                style={[
                  styles.modalPrimaryBtn,
                  { backgroundColor: '#A32626' },
                ]}
                testID="quotation-confirm-reject"
              >
                {rejectMutation.isPending ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={[styles.primaryButtonText, { color: '#FFFFFF' }]}>
                    {isArabic ? 'تأكيد الرفض' : 'Confirm reject'}
                  </Text>
                )}
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={rejectMutation.isPending}
                onPress={() => setRejectModalOpen(false)}
                style={[styles.modalSecondaryBtn, { borderColor: colors.border }]}
              >
                <Text
                  style={[styles.secondaryButtonText, { color: colors.foreground }]}
                >
                  {isArabic ? 'إلغاء' : 'Cancel'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center' },
  header: {
    minHeight: 75,
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 8,
    paddingBottom: 12,
  },
  backButton: {
    width: 46,
    height: 46,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleWrap: { flex: 1, alignItems: 'center', gap: 2, paddingHorizontal: 8 },
  headerTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 19, textAlign: 'center' },
  headerReference: { fontFamily: 'Cairo_600SemiBold', fontSize: 12 },
  headerSpacer: { width: 46 },
  scroll: { flex: 1, width: '100%' },
  scrollContent: { alignSelf: 'center', gap: 14, paddingTop: 14 },
  switcherRow: { gap: 8, paddingVertical: 2 },
  switcherPill: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  switcherPillText: { fontFamily: 'Cairo_600SemiBold', fontSize: 12 },
  statusStrip: { gap: 8, paddingVertical: 4 },
  statusChip: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  statusChipText: { fontFamily: 'Cairo_600SemiBold', fontSize: 12 },
  banner: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    padding: 12,
    alignItems: 'center',
    gap: 8,
  },
  bannerText: { flex: 1, fontFamily: 'Cairo_600SemiBold', fontSize: 13, lineHeight: 20 },
  card: {
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 16,
    gap: 12,
    shadowColor: '#4A2C1A',
    shadowOpacity: 0.035,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  notesCard: {
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 16,
    gap: 8,
  },
  notesBody: { fontFamily: 'Cairo_400Regular', fontSize: 13, lineHeight: 22 },
  statusSummaryRow: { alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  statusSummaryTextWrap: { flex: 1, gap: 2 },
  smallMutedLabel: { fontFamily: 'Cairo_400Regular', fontSize: 12 },
  statusHeadline: { fontFamily: 'Cairo_700Bold', fontSize: 16 },
  statusSubtext: { fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 19 },
  statusBadge: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  statusBadgeText: { fontFamily: 'Cairo_600SemiBold', fontSize: 12 },
  sectionTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 16 },
  infoRow: { justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  infoLabel: { fontFamily: 'Cairo_400Regular', fontSize: 13 },
  infoValue: { fontFamily: 'Cairo_600SemiBold', fontSize: 13 },
  moneyValue: { fontFamily: 'Cairo_600SemiBold', fontSize: 14 },
  productRow: { alignItems: 'center', gap: 10 },
  productImage: { width: 54, height: 54, borderRadius: 12 },
  imageFallback: { alignItems: 'center', justifyContent: 'center' },
  productCopy: { flex: 1, gap: 2 },
  productTitle: { fontFamily: 'Cairo_700Bold', fontSize: 14 },
  productMeta: { fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 18 },
  lineTotalWrap: { alignItems: 'flex-start', justifyContent: 'center' },
  lineTotal: { fontFamily: 'Cairo_700Bold', fontSize: 14 },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: 2 },
  totalHighlight: {
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  totalLabel: { fontFamily: 'Cairo_700Bold', fontSize: 15 },
  totalAmount: { fontFamily: 'Cairo_700Bold', fontSize: 17 },
  unpricedNote: { fontFamily: 'Cairo_400Regular', fontSize: 13, lineHeight: 21 },
  historyItem: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    padding: 12,
    gap: 4,
  },
  historyMessage: { fontFamily: 'Cairo_400Regular', fontSize: 13, lineHeight: 20 },
  historyDate: { fontFamily: 'Cairo_400Regular', fontSize: 11 },
  timelineRow: { alignItems: 'center', gap: 10 },
  timelineDot: { width: 9, height: 9, borderRadius: 5 },
  timelineCopy: { flex: 1, gap: 1 },
  timelineStatus: { fontFamily: 'Cairo_600SemiBold', fontSize: 13 },
  actionsBlock: { gap: 10, paddingTop: 2 },
  primaryButton: {
    minHeight: 52,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryButtonText: { fontFamily: 'Cairo_700Bold', fontSize: 15 },
  secondaryActionsRow: { gap: 10 },
  secondaryActionButton: {
    flex: 1,
    minHeight: 48,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  secondaryActionText: { fontFamily: 'Cairo_600SemiBold', fontSize: 14 },
  secondaryButton: {
    minHeight: 48,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  secondaryButtonText: { fontFamily: 'Cairo_600SemiBold', fontSize: 14 },
  centerState: {
    minHeight: 420,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    paddingHorizontal: 20,
  },
  stateIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 16, textAlign: 'center' },
  stateText: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 13,
    lineHeight: 21,
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(20, 14, 8, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 18,
    gap: 12,
  },
  modalTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 17 },
  modalBody: { fontFamily: 'Cairo_400Regular', fontSize: 13, lineHeight: 21 },
  modalInput: {
    minHeight: 92,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: 'Cairo_400Regular',
    fontSize: 13,
    textAlignVertical: 'top',
  },
  modalError: { fontFamily: 'Cairo_600SemiBold', fontSize: 12 },
  modalButtons: { gap: 10, paddingTop: 4 },
  modalPrimaryBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  modalSecondaryBtn: {
    minHeight: 46,
    minWidth: 90,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
});
