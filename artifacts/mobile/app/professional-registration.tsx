import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetAccountQueryKey,
  getGetCurrentUserQueryKey,
  getGetProfessionalApplicationQueryKey,
  useGetAccount,
  useGetProfessionalApplication,
  type ProfessionalAccountType,
} from '@workspace/api-client-react';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DocumentField } from '@/components/account/DocumentField';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { getAuthErrorMessage } from '@/lib/authErrorMessage';
import { sendApplication, type BusinessDocument } from '@/lib/business-document';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';
import { useAuth } from '@/providers/AuthProvider';

const SYRIAN_CITIES = [
  { code: 'damascus', ar: 'دمشق', en: 'Damascus' },
  { code: 'aleppo', ar: 'حلب', en: 'Aleppo' },
  { code: 'idlib', ar: 'إدلب', en: 'Idlib' },
  { code: 'daraa', ar: 'درعا', en: 'Daraa' },
  { code: 'homs', ar: 'حمص', en: 'Homs' },
  { code: 'hama', ar: 'حماة', en: 'Hama' },
  { code: 'latakia', ar: 'اللاذقية', en: 'Latakia' },
  { code: 'tartus', ar: 'طرطوس', en: 'Tartus' },
  { code: 'deir_ez_zor', ar: 'دير الزور', en: 'Deir ez-Zor' },
  { code: 'raqqa', ar: 'الرقة', en: 'Raqqa' },
  { code: 'hasakah', ar: 'الحسكة', en: 'Hasakah' },
  { code: 'quneitra', ar: 'القنيطرة', en: 'Quneitra' },
  { code: 'as_suwayda', ar: 'السويداء', en: 'As-Suwayda' },
  { code: 'rif_dimashq', ar: 'ريف دمشق', en: 'Rif Dimashq' },
] as const;

type FieldKey =
  | 'fullName'
  | 'email'
  | 'phone'
  | 'businessName'
  | 'referenceNumber'
  | 'document'
  | 'city'
  | 'detailedAddress';

function findCity(value: string) {
  const norm = value.trim().toLowerCase();
  return (
    SYRIAN_CITIES.find(
      (c) =>
        c.code === norm || c.en.toLowerCase() === norm || c.ar === value.trim(),
    ) ?? null
  );
}

export default function ProfessionalRegistrationScreen() {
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
  const applicationQuery = useGetProfessionalApplication({
    query: { enabled: authenticated, retry: false },
  });
  const editing = useLocalSearchParams<{ edit?: string }>().edit === '1';
  const [sending, setSending] = useState(false);

  const [accountType, setAccountType] =
    useState<ProfessionalAccountType>('pharmacist');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [document, setDocument] = useState<BusinessDocument | null>(null);
  const [cityCode, setCityCode] = useState('damascus');
  const [detailedAddress, setDetailedAddress] = useState('');
  const [additionalInfo, setAdditionalInfo] = useState('');
  const [cityModalOpen, setCityModalOpen] = useState(false);
  const [prefilled, setPrefilled] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<FieldKey, string>>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (prefilled || !accountQuery.data || applicationQuery.isLoading) return;
    const u = accountQuery.data.user;
    const application = applicationQuery.data?.application;
    setFullName(u.fullName || '');
    setEmail(u.email || '');
    setPhone(u.phone || '');
    if (u.accountType === 'merchant' || u.accountType === 'pharmacist') {
      setAccountType(application?.accountType ?? u.accountType);
    }
    setBusinessName(application?.businessName ?? '');
    setReferenceNumber(application?.referenceNumber ?? '');
    setAdditionalInfo(application?.additionalInfo ?? '');
    const matchedCity = findCity(application?.city || u.city || '');
    if (matchedCity) setCityCode(matchedCity.code);
    if (application?.detailedAddress || accountQuery.data.address) {
      setDetailedAddress(
        application?.detailedAddress ?? accountQuery.data.address ?? '',
      );
    }
    setPrefilled(true);
  }, [accountQuery.data, applicationQuery.data, applicationQuery.isLoading, prefilled]);

  const direction = isArabic ? 'row-reverse' : 'row';
  const textAlign = isArabic ? 'right' : 'left';
  const writingDirection = isArabic ? 'rtl' : 'ltr';
  const statusBarTop =
    Platform.OS === 'web'
      ? Math.max(insets.top, 67)
      : Math.max(insets.top, 8);
  const bottomInset =
    Platform.OS === 'web'
      ? Math.max(insets.bottom, 34)
      : Math.max(insets.bottom, 16);

  const selectedCity =
    SYRIAN_CITIES.find((c) => c.code === cityCode) ?? SYRIAN_CITIES[0];

  const existingApp = applicationQuery.data?.application ?? null;
  const userRole = accountQuery.data?.user.accountType;
  const pharmacist = accountType === 'pharmacist';
  const hasSavedDocument = existingApp?.hasDocument ?? false;
  const roleBlocked = userRole === 'admin' || userRole === 'delivery_agent';

  const clearFieldError = (key: FieldKey) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setSubmitError(null);
  };

  const validate = (): boolean => {
    const errors: Partial<Record<FieldKey, string>> = {};

    if (fullName.trim().length < 2) {
      errors.fullName = isArabic
        ? 'أدخل الاسم الكامل (حرفان على الأقل).'
        : 'Enter your full name (at least 2 characters).';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = isArabic
        ? 'أدخل بريدًا إلكترونيًا صحيحًا.'
        : 'Enter a valid email address.';
    }
    const phoneDigits = phone.replace(/\D/g, '');
    if (phoneDigits.length < 9 || phoneDigits.length > 15) {
      errors.phone = isArabic
        ? 'أدخل رقم هاتف سوري أو دولي صحيح.'
        : 'Enter a valid Syrian or international phone number.';
    }
    if (businessName.trim().length < 2) {
      errors.businessName =
        accountType === 'pharmacist'
          ? isArabic
            ? 'أدخل اسم الصيدلية أو المنشأة.'
            : 'Enter your pharmacy or facility name.'
          : isArabic
            ? 'أدخل اسم المتجر أو المنشأة التجارية.'
            : 'Enter your store or business name.';
    }
    if (referenceNumber.trim().length < 3) {
      errors.referenceNumber = pharmacist
        ? isArabic ? 'اكتب رقم القيد في نقابة الصيادلة.' : 'Enter your syndicate number.'
        : isArabic ? 'اكتب رقم السجل التجاري.' : 'Enter your commercial register number.';
    }
    if (pharmacist && !document && !hasSavedDocument) {
      errors.document = isArabic ? 'أضف صورة رخصة الصيدلية.' : 'Add a photo of your pharmacy license.';
    }
    if (!findCity(cityCode)) {
      errors.city = isArabic ? 'اختر المدينة.' : 'Select a city.';
    }
    if (detailedAddress.trim().length < 3) {
      errors.detailedAddress = isArabic
        ? 'أدخل العنوان التفصيلي.'
        : 'Enter a detailed address.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async () => {
    if (sending || !accessToken) return;
    setSubmitError(null);
    if (!validate()) {
      setSubmitError(isArabic ? 'في خانات ناقصة فوق، كمّلها وابعت.' : 'Some fields above need your attention.');
      return;
    }

    setSending(true);
    try {
      await sendApplication(
        {
          accountType,
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          businessName: businessName.trim(),
          referenceNumber: referenceNumber.trim(),
          city: selectedCity.code,
          detailedAddress: detailedAddress.trim(),
          additionalInfo: additionalInfo.trim() || null,
        },
        document,
        accessToken,
      );

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getGetAccountQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getGetCurrentUserQueryKey() }),
        queryClient.invalidateQueries({
          queryKey: getGetProfessionalApplicationQueryKey(),
        }),
      ]);

      router.replace({
        pathname: '/account-verification-status',
        params: { lang: locale },
      } as never);
    } catch (error) {
      setSubmitError(
        getAuthErrorMessage(
          error,
          isArabic,
          isArabic
            ? 'تعذر إرسال طلب التسجيل المهني. حاول مرة أخرى.'
            : 'Could not submit your professional registration. Try again.',
        ),
      );
    } finally {
      setSending(false);
    }
  };

  const shopWithMyAccount = () =>
    router.replace({ pathname: '/home', params: { lang: locale } } as never);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          {
            borderBottomColor: colors.border,
            paddingTop: statusBarTop,
            flexDirection: direction,
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isArabic ? 'رجوع' : 'Back'}
          onPress={() =>
            accountQuery.data?.user.businessFileNeeded
              ? shopWithMyAccount()
              : router.canGoBack()
              ? router.back()
              : router.replace({ pathname: '/account', params: { lang: locale } } as never)
          }
          style={[
            styles.backButton,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
          testID="pro-reg-back"
        >
          <MaterialCommunityIcons
            name={isArabic ? 'arrow-right' : 'arrow-left'}
            size={20}
            color={colors.foreground}
          />
        </Pressable>
        <Text
          accessibilityRole="header"
          style={[styles.headerTitle, { color: colors.foreground }]}
        >
          {isArabic ? 'التسجيل المهني' : 'Professional Registration'}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      {!isSessionReady || (authenticated && (accountQuery.isLoading || applicationQuery.isLoading)) ? (
        <View style={styles.centerState}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : !authenticated ? (
        <View style={styles.centerState}>
          <View style={[styles.stateIcon, { backgroundColor: colors.accent }]}>
            <MaterialCommunityIcons
              name="account-lock-outline"
              size={34}
              color={colors.foreground}
            />
          </View>
          <Text style={[styles.stateTitle, { color: colors.foreground }]}>
            {isArabic
              ? 'سجّل الدخول أولًا للتقديم على حساب مهني'
              : 'Sign in first to apply for a professional account'}
          </Text>
          <Text style={[styles.stateBody, { color: colors.mutedForeground }]}>
            {isArabic
              ? 'يرتبط طلب التسجيل المهني بحسابك الموثّق في عسل إسراء الملكي لضمان مراجعة دقيقة وآمنة.'
              : 'Your professional application is linked to your verified Esraa Royal Honey account.'}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              router.push({
                pathname: '/login',
                params: { lang: locale, returnTo: 'professional-registration' },
              } as never)
            }
            style={[styles.submitButton, { backgroundColor: colors.foreground }]}
            testID="pro-reg-login"
          >
            <Text style={[styles.submitLabel, { color: colors.card }]}>
              {isArabic ? 'تسجيل الدخول' : 'Sign in'}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              router.push({ pathname: '/register', params: { lang: locale } } as never)
            }
            style={[styles.outlineButton, { borderColor: colors.border }]}
            testID="pro-reg-register"
          >
            <Text style={[styles.outlineLabel, { color: colors.foreground }]}>
              {isArabic ? 'إنشاء حساب جديد' : 'Create a new account'}
            </Text>
          </Pressable>
        </View>
      ) : roleBlocked ? (
        <View style={styles.centerState}>
          <Text style={[styles.stateTitle, { color: colors.foreground }]}>
            {isArabic
              ? 'هذا الحساب غير مؤهل للتسجيل المهني'
              : 'This account role cannot apply for professional registration'}
          </Text>
          <Text style={[styles.stateBody, { color: colors.mutedForeground }]}>
            {isArabic
              ? 'حسابات الإدارة ومندوبي التوصيل لا يمكن تحويلها عبر شاشة التسجيل المهني.'
              : 'Admin and delivery agent accounts cannot be changed through professional registration.'}
          </Text>
        </View>
      ) : existingApp &&
        (existingApp.approvalStatus === 'approved' ||
          (existingApp.approvalStatus === 'pending' && !existingApp.needsReply && !editing)) ? (
        <View style={styles.centerState}>
          <View style={[styles.stateIcon, { backgroundColor: colors.accent }]}>
            <MaterialCommunityIcons
              name={
                existingApp.approvalStatus === 'approved'
                  ? 'check-decagram-outline'
                  : 'clock-check-outline'
              }
              size={34}
              color={colors.primary}
            />
          </View>
          <Text style={[styles.stateTitle, { color: colors.foreground }]}>
            {existingApp.approvalStatus === 'approved'
              ? isArabic
                ? 'حسابك المهني معتمد بالفعل'
                : 'Your professional account is already approved'
              : isArabic
                ? 'لديك طلب تسجيل مهني قيد المراجعة'
                : 'Your professional application is pending review'}
          </Text>
          <Text style={[styles.stateBody, { color: colors.mutedForeground }]}>
            {[existingApp.businessName, existingApp.referenceNumber].filter(Boolean).join(' • ')}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              router.push({
                pathname: '/account-verification-status',
                params: { lang: locale },
              } as never)
            }
            style={[styles.submitButton, { backgroundColor: colors.foreground }]}
            testID="pro-reg-view-status"
          >
            <Text style={[styles.submitLabel, { color: colors.card }]}>
              {isArabic ? 'شوف حالة طلبك' : 'View request status'}
            </Text>
          </Pressable>
          {existingApp.approvalStatus === 'pending' ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.setParams({ edit: '1' })}
              style={[styles.outlineButton, { borderColor: colors.border }]}
              testID="pro-reg-edit"
            >
              <Text style={[styles.outlineLabel, { color: colors.foreground }]}>
                {isArabic ? 'عدّل بيانات الطلب' : 'Edit my request'}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : (
        <KeyboardAwareScrollViewCompat
          style={{ flex: 1 }}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: bottomInset + 24 },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          bottomOffset={64}
        >
          <View style={styles.intro}>
            <Text
              style={[
                styles.introTitle,
                { color: colors.foreground, textAlign, writingDirection },
              ]}
            >
              {isArabic ? 'انضم إلى شركاء عسل إسراء الملكي' : 'Join Esraa Royal Honey Partners'}
            </Text>
            <Text
              style={[
                styles.introSubtitle,
                { color: colors.mutedForeground, textAlign, writingDirection },
              ]}
            >
              {isArabic
                ? 'قدّم طلبك للحصول على حساب مهني مخصص للتجار أو الصيادلة، مع مراجعة إدارية لضمان موثوقية الشراكة.'
                : 'Apply for a professional account for merchants or pharmacists, subject to administrative review.'}
            </Text>
          </View>

          {existingApp && (existingApp.needsReply || existingApp.approvalStatus === 'rejected') && existingApp.reviewNotes ? (
            <View style={[styles.approvalNotice, { backgroundColor: colors.accent, borderColor: colors.primary, flexDirection: direction }]} testID="pro-reg-store-note">
              <MaterialCommunityIcons color={colors.foreground} name="message-alert-outline" size={20} />
              <Text style={[styles.approvalNoticeText, { color: colors.foreground, textAlign, writingDirection }]}>
                {isArabic ? `رسالة من المتجر: ${existingApp.reviewNotes}` : `Message from the store: ${existingApp.reviewNotes}`}
              </Text>
            </View>
          ) : null}

          <Text
            style={[
              styles.sectionLabel,
              { color: colors.foreground, textAlign, writingDirection },
            ]}
          >
            {isArabic ? 'اختر نوع الحساب المهني' : 'Select professional account type'}
          </Text>

          {/* Two side-by-side selection cards matching Stitch screenshot */}
          <View
            accessibilityRole="radiogroup"
            style={[styles.typeGrid, { flexDirection: direction }]}
          >
            {(
              [
                {
                  id: 'merchant' as const,
                  icon: 'storefront-outline' as const,
                  titleAr: 'تاجر',
                  titleEn: 'Merchant',
                  descAr: 'بدنا رقم السجل التجاري',
                  descEn: 'Needs a commercial register number',
                },
                {
                  id: 'pharmacist' as const,
                  icon: 'medical-bag' as const,
                  titleAr: 'صيدلي',
                  titleEn: 'Pharmacist',
                  descAr: 'بدنا رقم النقابة وصورة الرخصة',
                  descEn: 'Needs a syndicate number and license photo',
                },
              ] as const
            ).map((item) => {
              const selected = accountType === item.id;
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  onPress={() => {
                    setAccountType(item.id);
                    setFieldErrors({});
                    setSubmitError(null);
                  }}
                  style={[
                    styles.typeCard,
                    {
                      backgroundColor: colors.card,
                      borderColor: selected ? colors.primary : colors.border,
                      borderWidth: selected ? 1.5 : StyleSheet.hairlineWidth,
                    },
                  ]}
                  testID={`pro-type-${item.id}`}
                >
                  <View
                    style={[
                      styles.typeCardTop,
                      { flexDirection: direction },
                    ]}
                  >
                    <View
                      style={[
                        styles.typeIconTile,
                        {
                          backgroundColor: selected
                            ? colors.accent
                            : colors.secondary,
                        },
                      ]}
                    >
                      <MaterialCommunityIcons
                        name={item.icon}
                        size={20}
                        color={colors.foreground}
                      />
                    </View>
                    <MaterialCommunityIcons
                      name={selected ? 'check-circle' : 'circle-outline'}
                      size={20}
                      color={selected ? colors.primary : colors.border}
                    />
                  </View>
                  <Text
                    style={[
                      styles.typeTitle,
                      { color: colors.foreground, textAlign, writingDirection },
                    ]}
                  >
                    {isArabic ? item.titleAr : item.titleEn}
                  </Text>
                  <Text
                    style={[
                      styles.typeDesc,
                      {
                        color: colors.mutedForeground,
                        textAlign,
                        writingDirection,
                      },
                    ]}
                  >
                    {isArabic ? item.descAr : item.descEn}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Form Card */}
          <View
            style={[
              styles.formCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <FormInput
              label={isArabic ? 'الاسم الكامل' : 'Full name'}
              placeholder={isArabic ? 'أدخل اسمك الكامل' : 'Enter your full name'}
              value={fullName}
              onChangeText={(v) => {
                setFullName(v);
                clearFieldError('fullName');
              }}
              error={fieldErrors.fullName}
              isArabic={isArabic}
              colors={colors}
              testID="pro-input-fullName"
            />

            <FormInput
              label={isArabic ? 'البريد الإلكتروني' : 'Email'}
              placeholder={isArabic ? 'البريد المرتبط بحسابك' : 'Account email'}
              value={email}
              onChangeText={(v) => {
                setEmail(v);
                clearFieldError('email');
              }}
              editable={false}
              keyboardType="email-address"
              autoCapitalize="none"
              icon="email-outline"
              error={fieldErrors.email}
              isArabic={isArabic}
              colors={colors}
              testID="pro-input-email"
            />

            <FormInput
              label={isArabic ? 'رقم الهاتف' : 'Phone number'}
              placeholder={isArabic ? 'رقم الهاتف المرتبط بحسابك' : 'Account phone'}
              value={phone}
              onChangeText={(v) => {
                setPhone(v);
                clearFieldError('phone');
              }}
              editable={false}
              keyboardType="phone-pad"
              icon="cellphone"
              error={fieldErrors.phone}
              isArabic={isArabic}
              colors={colors}
              ltrValue
              testID="pro-input-phone"
            />
            <Text
              style={[
                styles.fieldHint,
                { color: colors.mutedForeground, textAlign, writingDirection },
              ]}
            >
              {isArabic
                ? 'البريد والهاتف من حسابك. فيك تغيّر الهاتف من «بياناتي الشخصية».'
                : 'Email and phone come from your account. You can change the phone in Personal details.'}
            </Text>

            <FormInput
              label={
                accountType === 'pharmacist'
                  ? isArabic
                    ? 'اسم الصيدلية أو المنشأة'
                    : 'Pharmacy or facility name'
                  : isArabic
                    ? 'اسم المتجر أو المنشأة التجارية'
                    : 'Store or business name'
              }
              placeholder={
                accountType === 'pharmacist'
                  ? isArabic
                    ? 'مثال: صيدلية الشفاء'
                    : 'Example: Al-Shifa Pharmacy'
                  : isArabic
                    ? 'مثال: متجر الشام للعسل'
                    : 'Example: Al-Sham Honey Store'
              }
              value={businessName}
              onChangeText={(v) => {
                setBusinessName(v);
                clearFieldError('businessName');
              }}
              error={fieldErrors.businessName}
              isArabic={isArabic}
              colors={colors}
              testID="pro-input-businessName"
            />

            <FormInput
              label={pharmacist
                ? isArabic ? 'رقم القيد في نقابة الصيادلة' : 'Pharmacists syndicate number'
                : isArabic ? 'رقم السجل التجاري' : 'Commercial register number'}
              placeholder={isArabic ? 'متل ما هو مكتوب بالوثيقة' : 'As written on the document'}
              value={referenceNumber}
              onChangeText={(v) => {
                setReferenceNumber(v);
                clearFieldError('referenceNumber');
              }}
              error={fieldErrors.referenceNumber}
              isArabic={isArabic}
              colors={colors}
              testID="pro-input-referenceNumber"
            />

            <DocumentField
              label={pharmacist
                ? isArabic ? 'صورة رخصة الصيدلية' : 'Pharmacy license photo'
                : isArabic ? 'صورة السجل التجاري (اختياري)' : 'Commercial register photo (optional)'}
              hint={pharmacist
                ? isArabic ? 'صورة واضحة يبيّن فيها الاسم والرقم.' : 'A clear photo showing the name and number.'
                : isArabic ? 'الصورة بتسرّع الموافقة على حسابك.' : 'A photo speeds up your approval.'}
              value={document}
              hasSaved={hasSavedDocument}
              error={fieldErrors.document}
              onChange={(next) => {
                setDocument(next);
                clearFieldError('document');
              }}
              isArabic={isArabic}
            />

            {/* City picker */}
            <View style={styles.fieldWrap}>
              <Text
                style={[
                  styles.fieldLabel,
                  { color: colors.foreground, textAlign, writingDirection },
                ]}
              >
                {isArabic ? 'المدينة' : 'City'}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setCityModalOpen(true)}
                style={[
                  styles.inputShell,
                  {
                    borderColor: fieldErrors.city
                      ? colors.destructive
                      : colors.border,
                    backgroundColor: colors.background,
                    flexDirection: direction,
                  },
                ]}
                testID="pro-input-city"
              >
                <Text
                  style={[
                    styles.cityText,
                    { color: colors.foreground, textAlign, writingDirection },
                  ]}
                >
                  {isArabic ? selectedCity.ar : selectedCity.en}
                </Text>
                <MaterialCommunityIcons
                  name="chevron-down"
                  size={20}
                  color={colors.mutedForeground}
                />
              </Pressable>
              {fieldErrors.city ? (
                <Text style={[styles.errorText, { color: colors.destructive, textAlign }]}>
                  {fieldErrors.city}
                </Text>
              ) : null}
            </View>

            <FormInput
              label={isArabic ? 'العنوان التفصيلي' : 'Detailed address'}
              placeholder={
                isArabic ? 'الحي، الشارع، رقم البناء' : 'District, street, building'
              }
              value={detailedAddress}
              onChangeText={(v) => {
                setDetailedAddress(v);
                clearFieldError('detailedAddress');
              }}
              error={fieldErrors.detailedAddress}
              isArabic={isArabic}
              colors={colors}
              testID="pro-input-address"
            />

            <FormInput
              label={
                isArabic
                  ? existingApp?.needsReply ? 'ردّك على المتجر (اختياري)' : 'ملاحظة للمتجر (اختياري)'
                  : existingApp?.needsReply ? 'Your reply to the store (optional)' : 'Note to the store (optional)'
              }
              placeholder={
                isArabic ? 'أي شي بتحب نعرفه عن نشاطك' : 'Anything you want us to know'
              }
              value={additionalInfo}
              onChangeText={setAdditionalInfo}
              multiline
              isArabic={isArabic}
              colors={colors}
              testID="pro-input-additionalInfo"
            />

            {/* Approval notice box */}
            <View
              style={[
                styles.approvalNotice,
                {
                  backgroundColor: colors.accent,
                  borderColor: colors.primary,
                  flexDirection: direction,
                },
              ]}
            >
              <MaterialCommunityIcons
                name="shield-lock-outline"
                size={20}
                color={colors.foreground}
              />
              <Text
                style={[
                  styles.approvalNoticeText,
                  { color: colors.foreground, textAlign, writingDirection },
                ]}
              >
                {isArabic
                  ? 'تخضع الحسابات المهنية للمراجعة والموافقة الإدارية. تبقى الأسعار المهنية غير متاحة حتى اعتماد الحساب.'
                  : 'Professional accounts are subject to administrative review and approval. Professional pricing remains unavailable until approval.'}
              </Text>
            </View>

            {submitError ? (
              <Text
                accessibilityRole="alert"
                style={[styles.errorText, { color: colors.destructive, textAlign }]}
                testID="pro-reg-error"
              >
                {submitError}
              </Text>
            ) : null}

            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: sending }}
              disabled={sending}
              onPress={() => void handleSubmit()}
              style={({ pressed }) => [
                styles.submitButton,
                {
                  backgroundColor: colors.foreground,
                  opacity: pressed || sending ? 0.78 : 1,
                  flexDirection: direction,
                },
              ]}
              testID="pro-reg-submit"
            >
              {sending ? (
                <ActivityIndicator color={colors.card} size="small" />
              ) : (
                <>
                  <Text style={[styles.submitLabel, { color: colors.card }]}>
                    {isArabic ? 'ابعت الطلب للمراجعة' : 'Send for review'}
                  </Text>
                  <MaterialCommunityIcons
                    name={isArabic ? 'arrow-left' : 'arrow-right'}
                    size={18}
                    color={colors.card}
                  />
                </>
              )}
            </Pressable>

            {accountQuery.data?.user.businessFileNeeded ? (
              <>
                <Pressable
                  accessibilityRole="button"
                  onPress={shopWithMyAccount}
                  style={[styles.outlineButton, { borderColor: colors.border }]}
                  testID="pro-reg-later"
                >
                  <Text style={[styles.outlineLabel, { color: colors.foreground }]}>
                    {isArabic ? 'كمّل بحسابي هلأ، وبعبّي الطلب بعدين' : 'Continue with my account, finish this later'}
                  </Text>
                </Pressable>
                <Text style={[styles.stateBody, { color: colors.mutedForeground, textAlign: 'center' }]}>
                  {isArabic
                    ? 'حسابك جاهز وفيك تطلب بالأسعار العادية لحتى يتوثّق.'
                    : 'Your account is ready. You can order at regular prices until it is verified.'}
                </Text>
              </>
            ) : null}
          </View>
        </KeyboardAwareScrollViewCompat>
      )}

      {/* Syrian City Picker Modal */}
      <Modal
        visible={cityModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCityModalOpen(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setCityModalOpen(false)}
        >
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text
              style={[
                styles.modalTitle,
                { color: colors.foreground, textAlign },
              ]}
            >
              {isArabic ? 'اختر المدينة' : 'Select city'}
            </Text>
            <ScrollView style={{ maxHeight: 340 }}>
              {SYRIAN_CITIES.map((c) => {
                const active = c.code === cityCode;
                return (
                  <Pressable
                    key={c.code}
                    onPress={() => {
                      setCityCode(c.code);
                      clearFieldError('city');
                      setCityModalOpen(false);
                    }}
                    style={[
                      styles.cityOption,
                      {
                        backgroundColor: active ? colors.accent : 'transparent',
                        flexDirection: direction,
                      },
                    ]}
                    testID={`pro-city-${c.code}`}
                  >
                    <Text
                      style={[
                        styles.cityOptionText,
                        { color: colors.foreground, textAlign },
                      ]}
                    >
                      {isArabic ? c.ar : c.en}
                    </Text>
                    {active ? (
                      <MaterialCommunityIcons
                        name="check"
                        size={18}
                        color={colors.primary}
                      />
                    ) : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

function FormInput({
  label,
  placeholder,
  value,
  onChangeText,
  error,
  icon,
  keyboardType,
  autoCapitalize,
  multiline,
  ltrValue,
  editable = true,
  isArabic,
  colors,
  testID,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (v: string) => void;
  error?: string;
  icon?: 'email-outline' | 'cellphone';
  keyboardType?: 'default' | 'email-address' | 'phone-pad';
  autoCapitalize?: 'none' | 'sentences';
  multiline?: boolean;
  ltrValue?: boolean;
  editable?: boolean;
  isArabic: boolean;
  colors: ReturnType<typeof useOnboardingColors>;
  testID: string;
}) {
  const textAlign = isArabic ? 'right' : 'left';
  const writingDirection = isArabic ? 'rtl' : 'ltr';
  return (
    <View style={styles.fieldWrap}>
      <Text
        style={[
          styles.fieldLabel,
          { color: colors.foreground, textAlign, writingDirection },
        ]}
      >
        {label}
      </Text>
      <View
        style={[
          styles.inputShell,
          multiline && styles.multilineShell,
          {
            borderColor: error ? colors.destructive : colors.border,
            backgroundColor: colors.background,
            flexDirection: isArabic ? 'row-reverse' : 'row',
          },
        ]}
      >
        {icon ? (
          <MaterialCommunityIcons
            name={icon}
            size={18}
            color={colors.mutedForeground}
          />
        ) : null}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          editable={editable}
          placeholder={placeholder}
          placeholderTextColor={colors.mutedForeground}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          multiline={multiline}
          numberOfLines={multiline ? 3 : 1}
          style={[
            styles.input,
            multiline && styles.multilineInput,
            {
              color: colors.foreground,
              textAlign: ltrValue ? 'left' : textAlign,
              writingDirection: ltrValue ? 'ltr' : writingDirection,
            },
          ]}
          testID={testID}
        />
      </View>
      {error ? (
        <Text style={[styles.errorText, { color: colors.destructive, textAlign }]}>
          {error}
        </Text>
      ) : null}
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
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSpacer: { width: 38, height: 38 },
  headerTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 16 },
  content: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    paddingHorizontal: 18,
    paddingTop: 14,
    gap: 14,
  },
  intro: { gap: 4 },
  introTitle: { fontFamily: 'Cairo_700Bold', fontSize: 18, lineHeight: 28 },
  introSubtitle: { fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 20 },
  sectionLabel: { fontFamily: 'Cairo_700Bold', fontSize: 13 },
  typeGrid: { gap: 10 },
  typeCard: {
    flex: 1,
    borderRadius: 18,
    padding: 13,
    gap: 6,
  },
  typeCardTop: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  typeIconTile: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeTitle: { fontFamily: 'Cairo_700Bold', fontSize: 14 },
  typeDesc: { fontFamily: 'Cairo_400Regular', fontSize: 10.5, lineHeight: 16 },
  formCard: {
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 16,
    gap: 12,
  },
  fieldWrap: { gap: 5 },
  fieldLabel: { fontFamily: 'Cairo_600SemiBold', fontSize: 12 },
  fieldHint: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 11,
    lineHeight: 17,
    marginTop: -4,
  },
  inputShell: {
    minHeight: 46,
    borderRadius: 13,
    borderWidth: 1,
    paddingHorizontal: 12,
    alignItems: 'center',
    gap: 8,
  },
  multilineShell: {
    minHeight: 84,
    alignItems: 'flex-start',
    paddingVertical: 10,
  },
  input: {
    flex: 1,
    fontFamily: 'Cairo_400Regular',
    fontSize: 13,
    paddingVertical: 8,
  },
  multilineInput: {
    minHeight: 62,
    textAlignVertical: 'top',
  },
  cityText: { flex: 1, fontFamily: 'Cairo_500Medium', fontSize: 13 },
  errorText: { fontFamily: 'Cairo_500Medium', fontSize: 11 },
  approvalNotice: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    alignItems: 'flex-start',
    gap: 10,
    marginTop: 2,
  },
  approvalNoticeText: {
    flex: 1,
    fontFamily: 'Cairo_500Medium',
    fontSize: 11,
    lineHeight: 18,
  },
  submitButton: {
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
    marginTop: 4,
  },
  submitLabel: { fontFamily: 'Cairo_700Bold', fontSize: 14 },
  outlineButton: {
    minHeight: 44,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    width: '100%',
  },
  outlineLabel: { fontFamily: 'Cairo_600SemiBold', fontSize: 13 },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 12,
    maxWidth: 440,
    alignSelf: 'center',
    width: '100%',
  },
  stateIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 16, textAlign: 'center' },
  stateBody: { fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 20, textAlign: 'center' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 16,
    gap: 10,
    maxWidth: 420,
    width: '100%',
    alignSelf: 'center',
  },
  modalTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 15 },
  cityOption: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cityOptionText: { fontFamily: 'Cairo_500Medium', fontSize: 13 },
});
