import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  getGetAdminDeliveryPricingQueryKey,
  SYRIAN_CITIES,
  useGetAccount,
  useGetAdminDeliveryPricing,
  usePreviewAdminDeliveryPricing,
  useUpdateAdminDeliveryPricing,
  type AdminDeliveryPricingRequest,
  type AdminDeliveryPricingSettings,
  type AddressCityCode,
  type DeliveryPricingMode,
} from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';
import { useAuth } from '@/providers/AuthProvider';

type TierDraft = { id?: string; fromKm: string; toKm: string; feeSyp: string; isActive: boolean };
type ZoneDraft = {
  id?: string;
  nameAr: string;
  nameEn: string;
  cityCode: AddressCityCode;
  centerLatitude: string;
  centerLongitude: string;
  radiusKm: string;
  feeSyp: string;
  isActive: boolean;
};
type PricingDraft = {
  mode: DeliveryPricingMode;
  isActive: boolean;
  originLatitude: string;
  originLongitude: string;
  maximumDistanceKm: string;
  baseFeeSyp: string;
  pricePerKmSyp: string;
  includedDistanceKm: string;
  minimumFeeSyp: string;
  maximumFeeSyp: string;
  tiers: TierDraft[];
  zones: ZoneDraft[];
};

const emptyDraft = (): PricingDraft => ({
  mode: 'zones',
  isActive: false,
  originLatitude: '',
  originLongitude: '',
  maximumDistanceKm: '',
  baseFeeSyp: '',
  pricePerKmSyp: '',
  includedDistanceKm: '',
  minimumFeeSyp: '',
  maximumFeeSyp: '',
  tiers: [],
  zones: [],
});

function draftFromSettings(settings: AdminDeliveryPricingSettings | null): PricingDraft {
  if (!settings) return emptyDraft();
  return {
    mode: settings.mode,
    isActive: settings.isActive,
    originLatitude: settings.originLatitude === null ? '' : String(settings.originLatitude),
    originLongitude: settings.originLongitude === null ? '' : String(settings.originLongitude),
    maximumDistanceKm: settings.maximumDistanceKm === null ? '' : String(settings.maximumDistanceKm),
    baseFeeSyp: settings.baseFeeSyp ?? '',
    pricePerKmSyp: settings.pricePerKmSyp ?? '',
    includedDistanceKm:
      settings.includedDistanceKm === null ? '' : String(settings.includedDistanceKm),
    minimumFeeSyp: settings.minimumFeeSyp ?? '',
    maximumFeeSyp: settings.maximumFeeSyp ?? '',
    tiers: settings.tiers.map((tier) => ({
      id: tier.id,
      fromKm: String(tier.fromKm),
      toKm: String(tier.toKm),
      feeSyp: tier.feeSyp,
      isActive: tier.isActive,
    })),
    zones: settings.zones.map((zone) => ({
      id: zone.id,
      nameAr: zone.nameAr,
      nameEn: zone.nameEn,
      cityCode: zone.cityCode,
      centerLatitude: String(zone.centerLatitude),
      centerLongitude: String(zone.centerLongitude),
      radiusKm: String(zone.radiusKm),
      feeSyp: zone.feeSyp ?? '',
      isActive: zone.isActive,
    })),
  };
}

function numberField(value: string, label: string): number {
  const parsed = Number(value.replace(',', '.'));
  if (!value.trim() || !Number.isFinite(parsed)) {
    throw new Error(`${label}: ${value.trim() ? 'invalid' : 'required'}`);
  }
  return parsed;
}

function toRequest(draft: PricingDraft): AdminDeliveryPricingRequest {
  const hasOriginCoordinates =
    draft.originLatitude.trim() !== '' || draft.originLongitude.trim() !== '';
  const common = {
    mode: draft.mode,
    isActive: draft.isActive,
    originLatitude: draft.mode === 'zones' && !hasOriginCoordinates
      ? null
      : numberField(draft.originLatitude, 'origin latitude'),
    originLongitude: draft.mode === 'zones' && !hasOriginCoordinates
      ? null
      : numberField(draft.originLongitude, 'origin longitude'),
    maximumDistanceKm: draft.mode === 'zones' && !draft.maximumDistanceKm.trim()
      ? null
      : numberField(draft.maximumDistanceKm, 'maximum distance'),
    baseFeeSyp: draft.mode === 'per_kilometer' ? draft.baseFeeSyp.trim() || null : null,
    pricePerKmSyp: draft.mode === 'per_kilometer' ? draft.pricePerKmSyp.trim() || null : null,
    includedDistanceKm: draft.mode === 'per_kilometer' && draft.includedDistanceKm.trim()
      ? numberField(draft.includedDistanceKm, 'included distance')
      : null,
    minimumFeeSyp: draft.mode === 'per_kilometer' ? draft.minimumFeeSyp.trim() || null : null,
    maximumFeeSyp: draft.mode === 'per_kilometer' ? draft.maximumFeeSyp.trim() || null : null,
    tiers: draft.mode === 'distance_tiers' ? draft.tiers.map((tier, index) => ({
      ...(tier.id ? { id: tier.id } : {}),
      fromKm: numberField(tier.fromKm, `tier ${index + 1} start`),
      toKm: numberField(tier.toKm, `tier ${index + 1} end`),
      feeSyp: tier.feeSyp.trim(),
      isActive: tier.isActive,
      sortOrder: index,
    })) : [],
    zones: draft.mode === 'zones' ? draft.zones.map((zone, index) => ({
      ...(zone.id ? { id: zone.id } : {}),
      nameAr: zone.nameAr.trim(),
      nameEn: zone.nameEn.trim(),
      cityCode: zone.cityCode,
      centerLatitude: numberField(zone.centerLatitude, `zone ${index + 1} latitude`),
      centerLongitude: numberField(zone.centerLongitude, `zone ${index + 1} longitude`),
      radiusKm: numberField(zone.radiusKm, `zone ${index + 1} radius`),
      feeSyp: zone.feeSyp.trim() || null,
      isActive: zone.isActive,
      sortOrder: index,
    })) : [],
  };
  return common;
}

function errorMessage(error: unknown, isArabic: boolean): string {
  const record = error && typeof error === 'object' ? error as Record<string, unknown> : null;
  const data = record && 'data' in record && record.data && typeof record.data === 'object'
    ? record.data as Record<string, unknown>
    : null;
  const code = typeof data?.code === 'string' ? data.code : '';
  const safeCopy: Record<string, [string, string]> = {
    ADMIN_ONLY: ['هذه الشاشة مخصّصة للمسؤولين النشطين فقط.', 'This screen is limited to active administrators.'],
    INVALID_DELIVERY_PRICING: ['تحقق من إعدادات الرسوم ونطاقات المسافة.', 'Check the fee settings and distance ranges.'],
    INVALID_COORDINATES: ['تحقق من صحة الإحداثيات المدخلة.', 'Check that the coordinates are valid.'],
    NO_DELIVERY_PRICING: ['لم تُضبط رسوم التوصيل بعد.', 'Delivery pricing has not been configured yet.'],
    ADDRESS_COORDINATES_REQUIRED: ['أدخل إحداثيات عنوان التوصيل.', 'Enter the delivery address coordinates.'],
    DISTANCE_OUT_OF_RANGE: ['الوجهة خارج أقصى مسافة توصيل.', 'The destination is beyond the maximum delivery distance.'],
    ZONE_NOT_COVERED: ['الوجهة خارج مناطق التوصيل المحددة.', 'The destination is outside the configured delivery zones.'],
  };
  if (safeCopy[code]) return isArabic ? safeCopy[code]![0] : safeCopy[code]![1];
  return isArabic
    ? 'تعذر إتمام العملية. تحقق من البيانات والاتصال وحاول مرة أخرى.'
    : 'The request could not be completed. Check the information and connection, then try again.';
}

export default function AdminDeliveryPricingScreen() {
  const { locale } = useAppPreferences();
  const isArabic = locale === 'ar';
  const textDirection = isArabic ? 'rtl' : 'ltr';
  const rowDirection = isArabic ? 'row-reverse' : 'row';
  const t = (ar: string, en: string) => isArabic ? ar : en;
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { accessToken, isSessionReady } = useAuth();
  const authenticated = isSessionReady && Boolean(accessToken);
  const accountQuery = useGetAccount({ query: { enabled: authenticated, retry: false } });
  const isAdmin =
    accountQuery.data?.user.accountType === 'admin' &&
    accountQuery.data.user.status === 'active';
  const pricingQuery = useGetAdminDeliveryPricing({
    query: { enabled: authenticated && isAdmin, retry: false },
  });
  const updateMutation = useUpdateAdminDeliveryPricing();
  const previewMutation = usePreviewAdminDeliveryPricing();
  const [draft, setDraft] = useState<PricingDraft>(emptyDraft);
  const [draftReady, setDraftReady] = useState(false);
  const [working, setWorking] = useState<'save' | 'preview' | 'location' | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [previewCity, setPreviewCity] = useState<AddressCityCode | null>(null);
  const [destinationLatitude, setDestinationLatitude] = useState('');
  const [destinationLongitude, setDestinationLongitude] = useState('');
  const [previewResult, setPreviewResult] = useState<{
    distance: number;
    fee: string;
    matchedRule: string;
  } | null>(null);

  useEffect(() => {
    if (!pricingQuery.isSuccess) return;
    setDraft(draftFromSettings(pricingQuery.data.settings));
    setDraftReady(true);
  }, [pricingQuery.data, pricingQuery.isSuccess]);

  const topInset = Platform.OS === 'web' ? Math.max(insets.top, 67) : insets.top;
  const bottomInset = Platform.OS === 'web' ? Math.max(insets.bottom, 34) : insets.bottom;
  const updateDraft = (patch: Partial<PricingDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setActionError(null);
    setNotice(null);
  };
  const field = (
    label: string,
    value: string,
    onChangeText: (next: string) => void,
    testID: string,
    numeric = false,
  ) => (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.foreground, writingDirection: textDirection }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        keyboardType={numeric ? 'decimal-pad' : 'default'}
        onChangeText={(next) => {
          onChangeText(next);
          setActionError(null);
          setPreviewResult(null);
        }}
        placeholder={label}
        placeholderTextColor={colors.mutedForeground}
        style={[
          styles.input,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            color: colors.foreground,
            textAlign: numeric || !isArabic ? 'left' : 'right',
            writingDirection: numeric ? 'ltr' : textDirection,
          },
        ]}
        testID={testID}
        value={value}
      />
    </View>
  );
  const card = (title: string, children: React.ReactNode, testID?: string) => (
    <View
      key={testID ?? title}
      style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
      testID={testID}
    >
      <Text style={[styles.sectionTitle, { color: colors.foreground, writingDirection: textDirection }]}>{title}</Text>
      {children}
    </View>
  );
  const getCurrentOrigin = async () => {
    setWorking('location');
    setActionError(null);
    try {
      let permission = await Location.getForegroundPermissionsAsync();
      if (!permission.granted) permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        throw new Error(t('لم يُسمح بالوصول إلى الموقع.', 'Location permission was not granted.'));
      }
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      updateDraft({
        originLatitude: position.coords.latitude.toFixed(6),
        originLongitude: position.coords.longitude.toFixed(6),
      });
    } catch (error) {
      setActionError(
        error instanceof Error && error.message.includes('permission')
          ? error.message
          : t('تعذر تحديد الموقع. أدخل الإحداثيات يدويًا.', 'Could not get your location. Enter coordinates manually.'),
      );
    } finally {
      setWorking(null);
    }
  };
  const save = async () => {
    setWorking('save');
    setActionError(null);
    setNotice(null);
    try {
      const request = toRequest(draft);
      await updateMutation.mutateAsync({ data: request });
      await queryClient.invalidateQueries({ queryKey: getGetAdminDeliveryPricingQueryKey() });
      setNotice(t('تم حفظ إعدادات التسعير.', 'Pricing settings saved.'));
    } catch (error) {
      setActionError(
        error instanceof Error && !('data' in error)
          ? t('تحقق من إكمال جميع الحقول المطلوبة.', 'Complete all required fields with valid values.')
          : errorMessage(error, isArabic),
      );
    } finally {
      setWorking(null);
    }
  };
  const preview = async () => {
    setWorking('preview');
    setActionError(null);
    setPreviewResult(null);
    try {
      if (!previewCity) {
        throw new Error(t('اختر مدينة الوجهة للمعاينة.', 'Choose a destination city for the preview.'));
      }
      const response = await previewMutation.mutateAsync({
        data: {
          settings: toRequest(draft),
          cityCode: previewCity,
          destinationLatitude: numberField(destinationLatitude, 'destination latitude'),
          destinationLongitude: numberField(destinationLongitude, 'destination longitude'),
        },
      });
      setPreviewResult({
        distance: response.directDistanceKm,
        fee: response.feeSyp,
        matchedRule: response.matchedRule,
      });
    } catch (error) {
      setActionError(errorMessage(error, isArabic));
    } finally {
      setWorking(null);
    }
  };
  const addTier = () => {
    const last = draft.tiers[draft.tiers.length - 1];
    updateDraft({
      tiers: [
        ...draft.tiers,
        { fromKm: last?.toKm ?? '', toKm: '', feeSyp: '', isActive: false },
      ],
    });
  };
  const updateTier = (index: number, patch: Partial<TierDraft>) => {
    updateDraft({
      tiers: draft.tiers.map((tier, current) => current === index ? { ...tier, ...patch } : tier),
    });
  };
  const addZone = () => {
    updateDraft({
      zones: [
        ...draft.zones,
        {
          nameAr: '',
          nameEn: '',
          cityCode: SYRIAN_CITIES.find((city) => city.code === 'damascus')!.code,
          centerLatitude: '',
          centerLongitude: '',
          radiusKm: '',
          feeSyp: '',
          isActive: false,
        },
      ],
    });
  };
  const updateZone = (index: number, patch: Partial<ZoneDraft>) => {
    updateDraft({
      zones: draft.zones.map((zone, current) => current === index ? { ...zone, ...patch } : zone),
    });
  };
  const removeTier = (index: number) => {
    const tier = draft.tiers[index];
    if (tier?.id) {
      updateTier(index, { isActive: false });
      return;
    }
    updateDraft({ tiers: draft.tiers.filter((_, current) => current !== index) });
  };
  const removeZone = (index: number) => {
    const zone = draft.zones[index];
    if (zone?.id) {
      updateZone(index, { isActive: false });
      return;
    }
    updateDraft({ zones: draft.zones.filter((_, current) => current !== index) });
  };
  const locateZone = async (index: number) => {
    setWorking('location');
    setActionError(null);
    try {
      let permission = await Location.getForegroundPermissionsAsync();
      if (!permission.granted) permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) throw new Error('LOCATION_PERMISSION');
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      updateZone(index, {
        centerLatitude: position.coords.latitude.toFixed(6),
        centerLongitude: position.coords.longitude.toFixed(6),
      });
    } catch {
      setActionError(t('تعذر تحديد الموقع. أدخل الإحداثيات يدويًا.', 'Could not get your location. Enter coordinates manually.'));
    } finally {
      setWorking(null);
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          { borderBottomColor: colors.border, paddingTop: topInset, flexDirection: rowDirection },
        ]}
      >
        <Pressable
          accessibilityLabel={t('رجوع', 'Back')}
          accessibilityRole="button"
          onPress={() => router.back()}
          style={[styles.backButton, { backgroundColor: colors.card, borderColor: colors.border }]}
          testID="admin-delivery-pricing-back"
        >
          <MaterialCommunityIcons name={isArabic ? 'arrow-right' : 'arrow-left'} size={20} color={colors.foreground} />
        </Pressable>
        <Text accessibilityRole="header" style={[styles.headerTitle, { color: colors.foreground, writingDirection: textDirection }]}>
          {t('تسعير التوصيل', 'Delivery pricing')}
        </Text>
        <View style={styles.headerSpacer} />
      </View>
      {accountQuery.isLoading || !isSessionReady ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : !authenticated ? (
        <StateMessage
          title={t('سجّل الدخول كمسؤول', 'Sign in as an administrator')}
          body={t('تتطلب إدارة رسوم التوصيل صلاحية المسؤول النشط.', 'Delivery pricing requires an active administrator account.')}
          colors={colors}
          locale={locale}
          onAction={() => router.push({ pathname: '/login', params: { lang: locale } } as never)}
          actionLabel={t('تسجيل الدخول', 'Sign in')}
          testID="admin-delivery-pricing-sign-in"
        />
      ) : accountQuery.isError || !isAdmin ? (
        <StateMessage
          title={t('صلاحية الإدارة مطلوبة', 'Administrator access required')}
          body={t('هذه الشاشة مخصّصة للمسؤولين النشطين فقط.', 'This screen is limited to active administrators.')}
          colors={colors}
          locale={locale}
          testID="admin-delivery-pricing-forbidden"
        />
      ) : pricingQuery.isLoading || !draftReady ? (
        <View style={styles.center} accessibilityRole="progressbar">
          <ActivityIndicator color={colors.primary} size="large" />
          <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>
            {t('جارٍ تحميل الإعدادات', 'Loading pricing settings')}
          </Text>
        </View>
      ) : pricingQuery.isError ? (
        <StateMessage
          title={t('تعذر تحميل إعدادات التوصيل', 'Could not load delivery pricing')}
          body={errorMessage(pricingQuery.error, isArabic)}
          colors={colors}
          locale={locale}
          onAction={() => void pricingQuery.refetch()}
          actionLabel={t('إعادة المحاولة', 'Try again')}
          testID="admin-delivery-pricing-load-error"
        />
      ) : (
        <KeyboardAwareScrollViewCompat
          bottomOffset={88}
          contentContainerStyle={[styles.content, { paddingBottom: bottomInset + 28 }]}
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}
        >
          <Text style={[styles.intro, { color: colors.mutedForeground, writingDirection: textDirection }]}>
            {draft.mode === 'zones'
              ? t(
                  'تُحدَّد المنطقة بالمسافة المباشرة من مركزها. أضف المناطق وأسعارها المعتمدة، واترك المنطقة غير المجهزة غير مفعّلة.',
                  'Zones use direct-line distance from each center. Add approved rates and keep unconfigured zones inactive.',
                )
              : t(
                  'تُحسب الرسوم من المسافة المباشرة بين نقطة الانطلاق وعنوان العميل، وليس من مسافة الطريق. لا تُفعّل التسعير قبل إدخال إعدادات صحيحة.',
                  'Fees use direct-line distance from the origin to the customer address, not driving distance. Do not activate pricing until the settings are valid.',
                )}
          </Text>
          {draft.mode !== 'zones' ? card(
            t('نقطة الانطلاق والتغطية', 'Origin and coverage'),
            <>
              <View style={[styles.fieldsRow, { flexDirection: rowDirection }]}>
                <View style={styles.flexField}>{field(t('خط العرض', 'Latitude'), draft.originLatitude, (originLatitude) => updateDraft({ originLatitude }), 'delivery-pricing-origin-latitude', true)}</View>
                <View style={styles.flexField}>{field(t('خط الطول', 'Longitude'), draft.originLongitude, (originLongitude) => updateDraft({ originLongitude }), 'delivery-pricing-origin-longitude', true)}</View>
              </View>
              <Pressable
                accessibilityRole="button"
                disabled={working === 'location'}
                onPress={getCurrentOrigin}
                style={[styles.outlineButton, { borderColor: colors.border, flexDirection: rowDirection }]}
                testID="delivery-pricing-use-current-location"
              >
                {working === 'location' ? <ActivityIndicator color={colors.primary} size="small" /> : <MaterialCommunityIcons name="crosshairs-gps" size={17} color={colors.primary} />}
                <Text style={[styles.buttonText, { color: colors.foreground }]}>{t('استخدام موقعي كنقطة انطلاق', 'Use current location as origin')}</Text>
              </Pressable>
              {field(t('أقصى مسافة مباشرة (كم)', 'Maximum direct distance (km)'), draft.maximumDistanceKm, (maximumDistanceKm) => updateDraft({ maximumDistanceKm }), 'delivery-pricing-maximum-distance', true)}
            </>,
            'delivery-pricing-origin-card',
          ) : null}
          {card(
            t('طريقة احتساب الرسوم', 'Fee calculation method'),
            <View style={styles.modeList}>
              {([
                ['distance_tiers', t('شرائح المسافة', 'Distance tiers'), t('رسوم ثابتة لكل نطاق مسافة متصل.', 'A fixed fee for each continuous distance band.')],
                ['per_kilometer', t('سعر لكل كيلومتر', 'Per-kilometer rate'), t('رسوم أساسية مع سعر للمسافة بعد الجزء المشمول.', 'Base fee plus a rate after the included distance.')],
                ['zones', t('مناطق دائرية', 'Circular zones'), t('رسوم حسب مدينة ونصف قطر مباشر حول مركز المنطقة.', 'Fee by city and direct radius around each zone center.')],
              ] as const).map(([mode, title, description]) => (
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ checked: draft.mode === mode }}
                  key={mode}
                  onPress={() => updateDraft({ mode })}
                  style={[
                    styles.modeCard,
                    {
                      backgroundColor: draft.mode === mode ? colors.secondary : colors.background,
                      borderColor: draft.mode === mode ? colors.primary : colors.border,
                      flexDirection: rowDirection,
                    },
                  ]}
                  testID={`delivery-pricing-mode-${mode}`}
                >
                  <MaterialCommunityIcons name={draft.mode === mode ? 'radiobox-marked' : 'radiobox-blank'} size={20} color={colors.primary} />
                  <View style={styles.modeCopy}>
                    <Text style={[styles.modeTitle, { color: colors.foreground, writingDirection: textDirection }]}>{title}</Text>
                    <Text style={[styles.helper, { color: colors.mutedForeground, writingDirection: textDirection }]}>{description}</Text>
                  </View>
                </Pressable>
              ))}
            </View>,
            'delivery-pricing-mode-card',
          )}
          {draft.mode === 'distance_tiers' ? card(
            t('شرائح المسافة', 'Distance tiers'),
            <>
              {draft.tiers.map((tier, index) => (
                <View key={`tier-${index}`} style={[styles.dynamicCard, { borderColor: colors.border, backgroundColor: colors.background }]}>
                  <View style={[styles.fieldsRow, { flexDirection: rowDirection }]}>
                    <View style={styles.flexField}>{field(t('من (كم)', 'From (km)'), tier.fromKm, (fromKm) => updateTier(index, { fromKm }), `delivery-pricing-tier-${index}-from`, true)}</View>
                    <View style={styles.flexField}>{field(t('إلى (كم)', 'To (km)'), tier.toKm, (toKm) => updateTier(index, { toKm }), `delivery-pricing-tier-${index}-to`, true)}</View>
                  </View>
                  {field(t('الرسوم (ل.س)', 'Fee (SYP)'), tier.feeSyp, (feeSyp) => updateTier(index, { feeSyp }), `delivery-pricing-tier-${index}-fee`, true)}
                  {draft.tiers.length > 0 ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => removeTier(index)}
                      style={[styles.removeButton, { flexDirection: rowDirection }]}
                      testID={`delivery-pricing-tier-${index}-deactivate`}
                    >
                      <MaterialCommunityIcons name={tier.id ? 'eye-off-outline' : 'close-circle-outline'} size={17} color={colors.destructive} />
                      <Text style={[styles.removeText, { color: colors.destructive }]}>{tier.id ? t('إيقاف الشريحة', 'Deactivate tier') : t('إزالة المسودة', 'Remove draft')}</Text>
                    </Pressable>
                  ) : null}
                </View>
              ))}
              <ActionButton label={t('إضافة شريحة', 'Add tier')} icon="plus" onPress={addTier} colors={colors} testID="delivery-pricing-add-tier" outline />
            </>,
            'delivery-pricing-tiers-card',
          ) : null}
          {draft.mode === 'per_kilometer' ? card(
            t('التسعير لكل كيلومتر', 'Per-kilometer pricing'),
            <>
              {field(t('الرسوم الأساسية (ل.س)', 'Base fee (SYP)'), draft.baseFeeSyp, (baseFeeSyp) => updateDraft({ baseFeeSyp }), 'delivery-pricing-base-fee', true)}
              {field(t('السعر لكل كم (ل.س)', 'Price per km (SYP)'), draft.pricePerKmSyp, (pricePerKmSyp) => updateDraft({ pricePerKmSyp }), 'delivery-pricing-rate', true)}
              {field(t('المسافة المشمولة (كم)', 'Included distance (km)'), draft.includedDistanceKm, (includedDistanceKm) => updateDraft({ includedDistanceKm }), 'delivery-pricing-included-distance', true)}
              <View style={[styles.fieldsRow, { flexDirection: rowDirection }]}>
                <View style={styles.flexField}>{field(t('الحد الأدنى (اختياري)', 'Minimum fee (optional)'), draft.minimumFeeSyp, (minimumFeeSyp) => updateDraft({ minimumFeeSyp }), 'delivery-pricing-minimum-fee', true)}</View>
                <View style={styles.flexField}>{field(t('الحد الأقصى (اختياري)', 'Maximum fee (optional)'), draft.maximumFeeSyp, (maximumFeeSyp) => updateDraft({ maximumFeeSyp }), 'delivery-pricing-maximum-fee', true)}</View>
              </View>
            </>,
            'delivery-pricing-per-km-card',
          ) : null}
          {draft.mode === 'zones' ? card(
            t('مناطق التوصيل', 'Delivery zones'),
            <>
              {draft.zones.map((zone, index) => (
                <View key={`zone-${index}`} style={[styles.dynamicCard, { borderColor: colors.border, backgroundColor: colors.background }]} testID={`delivery-pricing-zone-${index}`}>
                  {field(t('اسم المنطقة بالعربية', 'Zone name in Arabic'), zone.nameAr, (nameAr) => updateZone(index, { nameAr }), `delivery-pricing-zone-${index}-name-ar`)}
                  {field(t('اسم المنطقة بالإنجليزية', 'Zone name in English'), zone.nameEn, (nameEn) => updateZone(index, { nameEn }), `delivery-pricing-zone-${index}-name-en`)}
                  <Text style={[styles.label, { color: colors.foreground, writingDirection: textDirection }]}>{t('المدينة', 'City')}</Text>
                  <View style={styles.cityGrid}>
                    {SYRIAN_CITIES.map((city) => (
                      <Pressable
                        accessibilityRole="radio"
                        accessibilityState={{ checked: zone.cityCode === city.code }}
                        key={city.code}
                        onPress={() => updateZone(index, { cityCode: city.code })}
                        style={[
                          styles.cityChip,
                          {
                            backgroundColor: zone.cityCode === city.code ? colors.secondary : colors.card,
                            borderColor: zone.cityCode === city.code ? colors.primary : colors.border,
                          },
                        ]}
                        testID={`delivery-pricing-zone-${index}-city-${city.code}`}
                      >
                        <Text style={[styles.cityText, { color: colors.foreground }]}>{isArabic ? city.ar : city.en}</Text>
                      </Pressable>
                    ))}
                  </View>
                  <View style={[styles.fieldsRow, { flexDirection: rowDirection }]}>
                    <View style={styles.flexField}>{field(t('مركز المنطقة — خط العرض', 'Zone center — latitude'), zone.centerLatitude, (centerLatitude) => updateZone(index, { centerLatitude }), `delivery-pricing-zone-${index}-latitude`, true)}</View>
                    <View style={styles.flexField}>{field(t('خط الطول', 'Longitude'), zone.centerLongitude, (centerLongitude) => updateZone(index, { centerLongitude }), `delivery-pricing-zone-${index}-longitude`, true)}</View>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    disabled={working === 'location'}
                    onPress={() => void locateZone(index)}
                    style={[styles.outlineButton, { borderColor: colors.border, flexDirection: rowDirection }]}
                    testID={`delivery-pricing-zone-${index}-use-current-location`}
                  >
                    <MaterialCommunityIcons name="crosshairs-gps" size={17} color={colors.primary} />
                    <Text style={[styles.buttonText, { color: colors.foreground }]}>{t('استخدام موقعي كمركز', 'Use my location as center')}</Text>
                  </Pressable>
                  <View style={[styles.fieldsRow, { flexDirection: rowDirection }]}>
                    <View style={styles.flexField}>{field(t('نصف القطر (كم)', 'Radius (km)'), zone.radiusKm, (radiusKm) => updateZone(index, { radiusKm }), `delivery-pricing-zone-${index}-radius`, true)}</View>
                    <View style={styles.flexField}>{field(t('الرسوم (ل.س)', 'Fee (SYP)'), zone.feeSyp, (feeSyp) => updateZone(index, { feeSyp, ...(!feeSyp.trim() ? { isActive: false } : {}) }), `delivery-pricing-zone-${index}-fee`, true)}</View>
                  </View>
                  <Text style={[styles.helper, { color: colors.mutedForeground, writingDirection: textDirection }]}>
                    {zone.feeSyp.trim() && Number(zone.feeSyp.replace(',', '.')) === 0
                      ? t('رسوم التوصيل لهذه المنطقة مجانية.', 'Delivery is free in this zone.')
                      : t('يمكن حفظ المنطقة دون رسوم، لكنها ستبقى غير متاحة حتى اعتماد سعرها.', 'A zone may be saved without a fee, but it stays unavailable until an approved fee is entered.')}
                  </Text>
                  <View style={[styles.switchRow, { flexDirection: rowDirection }]}>
                    <Text style={[styles.helper, { color: colors.foreground }]}>{t('تفعيل المنطقة', 'Enable zone')}</Text>
                    <Switch value={zone.isActive} disabled={!zone.feeSyp.trim()} onValueChange={(isActive) => updateZone(index, { isActive })} />
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => removeZone(index)}
                    style={[styles.removeButton, { flexDirection: rowDirection }]}
                    testID={`delivery-pricing-zone-${index}-deactivate`}
                  >
                    <MaterialCommunityIcons name={zone.id ? 'eye-off-outline' : 'close-circle-outline'} size={17} color={colors.destructive} />
                    <Text style={[styles.removeText, { color: colors.destructive }]}>{zone.id ? t('إيقاف المنطقة', 'Deactivate zone') : t('إزالة المسودة', 'Remove draft')}</Text>
                  </Pressable>
                </View>
              ))}
              <ActionButton label={t('إضافة منطقة', 'Add zone')} icon="plus" onPress={addZone} colors={colors} testID="delivery-pricing-add-zone" outline />
            </>,
            'delivery-pricing-zones-card',
          ) : null}
          {card(
            t('معاينة الرسوم', 'Fee preview'),
            <>
              <Text style={[styles.helper, { color: colors.mutedForeground, writingDirection: textDirection }]}>
                {t('المعاينة لا تحفظ الإعدادات ولا تنشئ طلبًا.', 'Preview does not save settings or create an order.')}
              </Text>
              <View style={styles.cityGrid}>
                {SYRIAN_CITIES.map((city) => (
                  <Pressable
                    accessibilityRole="radio"
                    accessibilityState={{ checked: previewCity === city.code }}
                    key={`preview-${city.code}`}
                    onPress={() => setPreviewCity(city.code)}
                    style={[
                      styles.cityChip,
                      {
                        backgroundColor: previewCity === city.code ? colors.secondary : colors.background,
                        borderColor: previewCity === city.code ? colors.primary : colors.border,
                      },
                    ]}
                    testID={`delivery-pricing-preview-city-${city.code}`}
                  >
                    <Text style={[styles.cityText, { color: colors.foreground }]}>{isArabic ? city.ar : city.en}</Text>
                  </Pressable>
                ))}
              </View>
              <View style={[styles.fieldsRow, { flexDirection: rowDirection }]}>
                <View style={styles.flexField}>{field(t('وجهة — خط العرض', 'Destination — latitude'), destinationLatitude, setDestinationLatitude, 'delivery-pricing-preview-latitude', true)}</View>
                <View style={styles.flexField}>{field(t('خط الطول', 'Longitude'), destinationLongitude, setDestinationLongitude, 'delivery-pricing-preview-longitude', true)}</View>
              </View>
              <ActionButton
                label={working === 'preview' ? t('جارٍ الحساب', 'Calculating') : t('احسب المسافة والرسوم', 'Calculate distance and fee')}
                icon="calculator-variant-outline"
                onPress={() => void preview()}
                colors={colors}
                testID="delivery-pricing-preview"
                disabled={working !== null}
              />
              {previewResult ? (
                <View style={[styles.previewResult, { backgroundColor: colors.secondary }]} testID="delivery-pricing-preview-result">
                  <Text style={[styles.helper, { color: colors.foreground, writingDirection: textDirection }]}>
                    {t(
                      draft.mode === 'zones' ? 'المسافة من مركز المنطقة' : 'المسافة المباشرة من نقطة الانطلاق',
                      draft.mode === 'zones' ? 'Distance from zone center' : 'Direct-line distance from origin',
                    )}: {previewResult.distance.toFixed(3)} km
                  </Text>
                  <Text style={[styles.resultFee, { color: colors.foreground }]}>
                    {Number(previewResult.fee) === 0 ? t('مجاني', 'Free') : `${previewResult.fee} ${t('ل.س', 'SYP')}`}
                  </Text>
                  <Text style={[styles.helper, { color: colors.mutedForeground }]}>{previewResult.matchedRule}</Text>
                </View>
              ) : null}
            </>,
            'delivery-pricing-preview-card',
          )}
          <View style={[styles.switchRow, styles.activeRow, { borderColor: colors.border, backgroundColor: colors.card, flexDirection: rowDirection }]}>
            <View style={styles.activeCopy}>
              <Text style={[styles.label, { color: colors.foreground, writingDirection: textDirection }]}>{t('تفعيل التسعير', 'Enable pricing')}</Text>
              <Text style={[styles.helper, { color: colors.mutedForeground, writingDirection: textDirection }]}>
                {t('عند الإيقاف، تبقى طرق التوصيل المدفوعة غير متاحة.', 'When disabled, courier delivery options remain unavailable.')}
              </Text>
            </View>
            <Switch
              accessibilityLabel={t('تفعيل التسعير', 'Enable pricing')}
              onValueChange={(isActive) => updateDraft({ isActive })}
              value={draft.isActive}
              testID="delivery-pricing-active-switch"
            />
          </View>
          {actionError ? (
            <View style={[styles.message, { backgroundColor: colors.secondary }]} testID="delivery-pricing-error">
              <MaterialCommunityIcons name="alert-circle-outline" size={18} color={colors.destructive} />
              <Text style={[styles.messageText, { color: colors.foreground, writingDirection: textDirection }]}>{actionError}</Text>
            </View>
          ) : null}
          {notice ? (
            <View style={[styles.message, { backgroundColor: colors.secondary }]} testID="delivery-pricing-saved">
              <MaterialCommunityIcons name="check-circle-outline" size={18} color={colors.primary} />
              <Text style={[styles.messageText, { color: colors.foreground, writingDirection: textDirection }]}>{notice}</Text>
            </View>
          ) : null}
          <ActionButton
            label={working === 'save' ? t('جارٍ الحفظ', 'Saving') : t('حفظ إعدادات التوصيل', 'Save delivery pricing')}
            icon="content-save-outline"
            onPress={() => void save()}
            colors={colors}
            testID="delivery-pricing-save"
            disabled={working !== null}
          />
        </KeyboardAwareScrollViewCompat>
      )}
    </View>
  );
}

function ActionButton({
  label,
  icon,
  onPress,
  colors,
  testID,
  outline = false,
  disabled = false,
}: {
  label: string;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  onPress: () => void;
  colors: ReturnType<typeof useOnboardingColors>;
  testID: string;
  outline?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.actionButton,
        {
          backgroundColor: outline ? 'transparent' : colors.primary,
          borderColor: colors.primary,
          opacity: disabled ? 0.55 : 1,
        },
      ]}
      testID={testID}
    >
      <MaterialCommunityIcons name={icon} size={18} color={outline ? colors.primary : colors.background} />
      <Text style={[styles.actionText, { color: outline ? colors.foreground : colors.background }]}>{label}</Text>
    </Pressable>
  );
}

function StateMessage({
  title,
  body,
  colors,
  locale,
  actionLabel,
  onAction,
  testID,
}: {
  title: string;
  body: string;
  colors: ReturnType<typeof useOnboardingColors>;
  locale: 'ar' | 'en';
  actionLabel?: string;
  onAction?: () => void;
  testID: string;
}) {
  const textDirection = locale === 'ar' ? 'rtl' : 'ltr';
  return (
    <View style={styles.stateWrap} testID={testID}>
      <MaterialCommunityIcons name="shield-lock-outline" size={36} color={colors.primary} />
      <Text style={[styles.stateTitle, { color: colors.foreground, writingDirection: textDirection }]}>{title}</Text>
      <Text style={[styles.stateBody, { color: colors.mutedForeground, writingDirection: textDirection }]}>{body}</Text>
      {actionLabel && onAction ? (
        <Pressable
          accessibilityRole="button"
          onPress={onAction}
          style={[styles.actionButton, { backgroundColor: colors.primary }]}
        >
          <Text style={[styles.actionText, { color: colors.background }]}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { minHeight: 60, paddingHorizontal: 17, alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: StyleSheet.hairlineWidth },
  backButton: { width: 38, height: 38, borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  headerSpacer: { width: 38, height: 38 },
  headerTitle: { flex: 1, textAlign: 'center', fontFamily: 'ElMessiri_700Bold', fontSize: 17 },
  content: { paddingHorizontal: 18, paddingTop: 18, gap: 14 },
  intro: { fontFamily: 'Cairo_400Regular', fontSize: 13, lineHeight: 21 },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 18, padding: 15, gap: 13 },
  sectionTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 15 },
  fieldsRow: { gap: 10 },
  flexField: { flex: 1, minWidth: 130 },
  field: { gap: 6, flex: 1 },
  label: { fontFamily: 'Cairo_600SemiBold', fontSize: 12 },
  input: { minHeight: 45, borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, paddingHorizontal: 11, fontFamily: 'Cairo_400Regular', fontSize: 13 },
  helper: { fontFamily: 'Cairo_400Regular', fontSize: 11, lineHeight: 18 },
  outlineButton: { minHeight: 41, borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 7 },
  buttonText: { fontFamily: 'Cairo_600SemiBold', fontSize: 12 },
  modeList: { gap: 8 },
  modeCard: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 13, padding: 11, gap: 9, alignItems: 'flex-start' },
  modeCopy: { flex: 1, gap: 3 },
  modeTitle: { fontFamily: 'Cairo_600SemiBold', fontSize: 13 },
  dynamicCard: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 14, padding: 11, gap: 10 },
  removeButton: { minHeight: 34, alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  removeText: { fontFamily: 'Cairo_600SemiBold', fontSize: 12 },
  cityGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  cityChip: { minHeight: 32, borderWidth: StyleSheet.hairlineWidth, borderRadius: 10, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  cityText: { fontFamily: 'Cairo_500Medium', fontSize: 10 },
  switchRow: { minHeight: 48, justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  activeRow: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 15, paddingHorizontal: 13, paddingVertical: 9 },
  activeCopy: { flex: 1, gap: 4 },
  previewResult: { borderRadius: 13, padding: 12, gap: 4 },
  resultFee: { fontFamily: 'Cairo_700Bold', fontSize: 19 },
  actionButton: { minHeight: 49, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  actionText: { fontFamily: 'Cairo_700Bold', fontSize: 13 },
  message: { borderRadius: 12, padding: 11, flexDirection: 'row', alignItems: 'center', gap: 8 },
  messageText: { flex: 1, fontFamily: 'Cairo_500Medium', fontSize: 12, lineHeight: 19 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 9 },
  loadingText: { fontFamily: 'Cairo_500Medium', fontSize: 13 },
  stateWrap: { flex: 1, padding: 24, alignItems: 'center', justifyContent: 'center', gap: 12 },
  stateTitle: { textAlign: 'center', fontFamily: 'ElMessiri_700Bold', fontSize: 17 },
  stateBody: { textAlign: 'center', fontFamily: 'Cairo_400Regular', fontSize: 13, lineHeight: 20 },
});
