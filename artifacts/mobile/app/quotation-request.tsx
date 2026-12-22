import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  type CatalogProduct,
  type SubmitQuotationPayload,
  SYRIAN_CITIES,
  useCreateQuotationRequest,
  useGetAccount,
  useListProducts,
} from '@workspace/api-client-react';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { resolveCatalogImage } from '@/lib/guestHomeCatalog';
import { useAuth } from '@/providers/AuthProvider';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';

const MAX_QUANTITY = 100_000;
const MAX_DELIVERY_NOTES = 500;
const MAX_REQUIREMENTS = 1000;

function createIdempotencyKey() {
  return `quote-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 14)}`;
}

function messageForError(error: unknown, locale: 'ar' | 'en') {
  const data =
    error && typeof error === 'object' && 'data' in error
      ? error.data
      : null;
  const code =
    data && typeof data === 'object' && 'code' in data
      ? String(data.code)
      : '';
  const translated: Record<'ar' | 'en', Record<string, string>> = {
    ar: {
      PROFESSIONAL_APPROVAL_REQUIRED:
        'يجب اعتماد حساب التاجر أو الصيدلي قبل إرسال طلب عرض السعر.',
      QUOTATION_PRODUCT_UNAVAILABLE:
        'أحد المنتجات لم يعد متاحًا. حدّث البحث ثم أعد المحاولة.',
      INVALID_QUOTATION_CITY: 'اختر مدينة سورية مدعومة.',
      INVALID_QUOTATION_ADDRESS: 'تحقق من عنوان التوصيل.',
      INVALID_QUOTATION_QUANTITY: 'تحقق من الكميات المطلوبة.',
      DUPLICATE_QUOTATION_PRODUCT: 'لا يمكن إضافة المنتج نفسه أكثر من مرة.',
      QUOTATION_REFERENCE_CONFLICT:
        'تعذر حفظ الطلب الآن. أعد المحاولة دون تغيير البيانات.',
    },
    en: {
      PROFESSIONAL_APPROVAL_REQUIRED:
        'Your merchant or pharmacist account must be approved before requesting a quote.',
      QUOTATION_PRODUCT_UNAVAILABLE:
        'A product is no longer available. Refresh the search and try again.',
      INVALID_QUOTATION_CITY: 'Choose a supported Syrian city.',
      INVALID_QUOTATION_ADDRESS: 'Check the delivery address.',
      INVALID_QUOTATION_QUANTITY: 'Check the requested quantities.',
      DUPLICATE_QUOTATION_PRODUCT: 'A product can only be added once.',
      QUOTATION_REFERENCE_CONFLICT:
        'The request could not be saved. Retry without changing the form.',
    },
  };
  if (translated[locale][code]) return translated[locale][code];
  if (data && typeof data === 'object' && 'message' in data) {
    const message = data.message;
    if (typeof message === 'string' && message.trim()) return message;
  }
  return locale === 'ar'
    ? 'تعذر إرسال الطلب. تحقق من الاتصال وحاول مرة أخرى.'
    : 'The request could not be submitted. Check your connection and retry.';
}

export default function QuotationRequestScreen() {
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
  const canRequest =
    Boolean(account?.professionalAccess) &&
    (account?.accountType === 'merchant' ||
      account?.accountType === 'pharmacist');
  const createMutation = useCreateQuotationRequest();

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedProducts, setSelectedProducts] = useState<CatalogProduct[]>([]);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [cityCode, setCityCode] = useState<string | null>(null);
  const [citySearch, setCitySearch] = useState('');
  const [cityPickerOpen, setCityPickerOpen] = useState(false);
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [additionalRequirements, setAdditionalRequirements] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedReference, setSubmittedReference] = useState<string | null>(
    null,
  );
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState(createIdempotencyKey);
  const searchInputRef = useRef<ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    const timeout = setTimeout(
      () => setDebouncedSearch(search.trim()),
      250,
    );
    return () => clearTimeout(timeout);
  }, [search]);

  const searchQuery = useListProducts(
    {
      q: debouncedSearch || undefined,
      availability: 'available',
      featuredOnly: false,
      locale,
      limit: 20,
    },
    {
      query: {
        enabled: canRequest,
        retry: false,
        staleTime: 20_000,
      },
    },
  );

  const quoteableProducts = useMemo(
    () =>
      (searchQuery.data?.items ?? []).filter(
        (product) =>
          !product.isSample &&
          !product.slug.toLowerCase().startsWith('hf-test-') &&
          product.availability === 'available',
      ),
    [searchQuery.data?.items],
  );
  const selectedCity = SYRIAN_CITIES.find((city) => city.code === cityCode);
  const filteredCities = useMemo(() => {
    const query = citySearch.trim().toLocaleLowerCase();
    if (!query) return SYRIAN_CITIES;
    return SYRIAN_CITIES.filter(
      (city) =>
        city.ar.toLocaleLowerCase().includes(query) ||
        city.en.toLocaleLowerCase().includes(query) ||
        city.code.toLocaleLowerCase().includes(query),
    );
  }, [citySearch]);

  const totalQuantity = selectedProducts.reduce(
    (sum, product) => sum + (quantities[product.id] ?? 1),
    0,
  );

  const onBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/home');
  };

  const addProduct = (product: CatalogProduct) => {
    setFormError(null);
    setSelectedProducts((current) =>
      current.some((item) => item.id === product.id)
        ? current
        : [...current, product],
    );
    setQuantities((current) => ({ ...current, [product.id]: 1 }));
  };

  const removeProduct = (productId: string) => {
    setSelectedProducts((current) =>
      current.filter((product) => product.id !== productId),
    );
    setQuantities((current) => {
      const next = { ...current };
      delete next[productId];
      return next;
    });
  };

  const changeQuantity = (productId: string, change: number) => {
    setQuantities((current) => {
      const nextQuantity = Math.min(
        MAX_QUANTITY,
        Math.max(1, (current[productId] ?? 1) + change),
      );
      return { ...current, [productId]: nextQuantity };
    });
  };

  const submitRequest = async () => {
    setFormError(null);
    if (!selectedProducts.length) {
      setFormError(
        isArabic ? 'أضف منتجًا واحدًا على الأقل.' : 'Add at least one product.',
      );
      return;
    }
    if (!cityCode) {
      setFormError(isArabic ? 'اختر مدينة التوصيل.' : 'Choose a delivery city.');
      return;
    }
    if (deliveryAddress.trim().length < 5) {
      setFormError(
        isArabic
          ? 'أدخل عنوان توصيل واضحًا لا يقل عن 5 أحرف.'
          : 'Enter a clear delivery address of at least 5 characters.',
      );
      return;
    }
    if (deliveryNotes.length > MAX_DELIVERY_NOTES) {
      setFormError(
        isArabic
          ? `ملاحظات التوصيل تتجاوز ${MAX_DELIVERY_NOTES} حرفًا.`
          : `Delivery notes are limited to ${MAX_DELIVERY_NOTES} characters.`,
      );
      return;
    }
    if (additionalRequirements.length > MAX_REQUIREMENTS) {
      setFormError(
        isArabic
          ? `المتطلبات الإضافية تتجاوز ${MAX_REQUIREMENTS} حرف.`
          : `Additional requirements are limited to ${MAX_REQUIREMENTS} characters.`,
      );
      return;
    }

    const payload: SubmitQuotationPayload = {
      items: selectedProducts.map((product) => ({
        productId: product.id,
        quantity: quantities[product.id] ?? 1,
      })),
      deliveryCityCode: cityCode,
      deliveryAddress: deliveryAddress.trim(),
      deliveryNotes: deliveryNotes.trim() || null,
      additionalRequirements: additionalRequirements.trim() || null,
      idempotencyKey,
    };
    try {
      const result = await createMutation.mutateAsync({ data: payload });
      setSubmittedReference(result.quotationRequest.referenceNumber);
      setSubmittedId(result.quotationRequest.id);
    } catch (error) {
      setFormError(messageForError(error, locale));
    }
  };

  const startNewRequest = () => {
    setSelectedProducts([]);
    setQuantities({});
    setCityCode(null);
    setDeliveryAddress('');
    setDeliveryNotes('');
    setAdditionalRequirements('');
    setSubmittedReference(null);
    setSubmittedId(null);
    setFormError(null);
    setIdempotencyKey(createIdempotencyKey());
  };

  const productName = (product: CatalogProduct) =>
    isArabic ? product.nameAr : product.nameEn;
  const productWeight = (product: CatalogProduct) => {
    const unit =
      isArabic && product.weightUnit === 'g'
        ? 'جم'
        : isArabic && product.weightUnit === 'kg'
          ? 'كجم'
          : product.weightUnit;
    return `${product.weight} ${unit}`;
  };

  const inputStyle = [
    styles.input,
    {
      backgroundColor: colors.card,
      borderColor: colors.input,
      color: colors.foreground,
      textAlign: isArabic ? 'right' : 'left',
      writingDirection,
    },
  ] as const;

  const fieldLabel = (label: string) => (
    <Text
      style={[
        styles.fieldLabel,
        {
          color: colors.foreground,
          textAlign: isArabic ? 'right' : 'left',
          writingDirection,
        },
      ]}
    >
      {label}
    </Text>
  );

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
        testID="quotation-back"
      >
        <MaterialCommunityIcons
          name={isArabic ? 'arrow-right' : 'arrow-left'}
          size={20}
          color={colors.foreground}
        />
      </Pressable>
      <View
        style={[
          styles.headerTitleWrap,
          { alignItems: isArabic ? 'flex-end' : 'flex-start' },
        ]}
      >
        <Text
          accessibilityRole="header"
          style={[
            styles.headerTitle,
            {
              color: colors.foreground,
              textAlign: isArabic ? 'right' : 'left',
              writingDirection,
            },
          ]}
        >
          {isArabic ? 'طلب عرض سعر' : 'Request a Quotation'}
        </Text>
        {canRequest ? (
          <Text
            style={[
              styles.headerSubtitle,
              {
                color: colors.mutedForeground,
                textAlign: isArabic ? 'right' : 'left',
                writingDirection,
              },
            ]}
          >
            {account?.accountType === 'merchant'
              ? isArabic
                ? 'حساب تاجر معتمد'
                : 'Approved merchant account'
              : isArabic
                ? 'حساب صيدلي معتمد'
                : 'Approved pharmacist account'}
          </Text>
        ) : null}
      </View>
      {canRequest ? (
        <View
          style={[styles.approvedBadge, { backgroundColor: colors.success }]}
          testID="quotation-approved-badge"
        >
          <Text
            style={[
              styles.approvedBadgeText,
              { color: colors.successForeground },
            ]}
          >
            {isArabic ? 'معتمد' : 'Approved'}
          </Text>
        </View>
      ) : (
        <View style={styles.headerSpacer} />
      )}
    </View>
  );

  const intro = (
    <Text
      style={[
        styles.intro,
        {
          color: colors.mutedForeground,
          textAlign: isArabic ? 'right' : 'left',
          writingDirection,
        },
      ]}
    >
      {isArabic
        ? 'يمكنك طلب عرض سعر مخصص لكميات الجملة والتوريد. وسيتولى فريق عسل إسراء الملكي دراسة طلبك والرد عليك بالتفاصيل.'
        : 'Request a quotation for wholesale quantities and supply. The Esraa Royal Honey team will review your request and reply with details.'}
    </Text>
  );

  const panel = (
    title: string,
    children: React.ReactNode,
    icon?: React.ComponentProps<typeof MaterialCommunityIcons>['name'],
    headerAction?: React.ReactNode,
  ) => (
    <View
      style={[
        styles.panel,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
    >
      <View style={[styles.panelHeading, { flexDirection: direction }]}>
        <View style={[styles.panelTitleGroup, { flexDirection: direction }]}>
          {icon ? (
            <MaterialCommunityIcons name={icon} size={20} color={colors.primary} />
          ) : null}
          <Text
            style={[
              styles.panelTitle,
              { color: colors.foreground, textAlign: isArabic ? 'right' : 'left' },
            ]}
          >
            {title}
          </Text>
        </View>
        {headerAction ?? null}
      </View>
      {children}
    </View>
  );

  const body = !isSessionReady ? (
    <View style={styles.centerState}>
      <ActivityIndicator color={colors.primary} />
      <Text style={[styles.stateText, { color: colors.mutedForeground }]}>
        {isArabic ? 'جارٍ التحقق من الحساب…' : 'Checking account…'}
      </Text>
    </View>
  ) : !authenticated ? (
    <View style={styles.centerState}>
      <View style={[styles.stateIcon, { backgroundColor: colors.secondary }]}>
        <MaterialCommunityIcons name="account-lock-outline" size={28} color={colors.foreground} />
      </View>
      <Text style={[styles.stateTitle, { color: colors.foreground, writingDirection }]}>
        {isArabic ? 'سجّل الدخول لمتابعة الطلب' : 'Sign in to request a quotation'}
      </Text>
      <Text style={[styles.stateText, { color: colors.mutedForeground, writingDirection }]}>
        {isArabic
          ? 'طلبات عروض الأسعار متاحة للحسابات المهنية المعتمدة فقط.'
          : 'Quotation requests are available to approved professional accounts only.'}
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={() =>
          router.push({
            pathname: '/login',
            params: { lang: locale, returnTo: 'quotation-request' },
          })
        }
        style={[styles.primaryButton, { backgroundColor: colors.foreground }]}
        testID="quotation-sign-in"
      >
        <Text style={[styles.primaryButtonText, { color: colors.card }]}>
          {isArabic ? 'تسجيل الدخول' : 'Sign in'}
        </Text>
      </Pressable>
    </View>
  ) : accountQuery.isPending ? (
    <View style={styles.centerState}>
      <ActivityIndicator color={colors.primary} />
      <Text style={[styles.stateText, { color: colors.mutedForeground }]}>
        {isArabic ? 'جارٍ تحميل بيانات الحساب…' : 'Loading account…'}
      </Text>
    </View>
  ) : accountQuery.isError ? (
    <View style={styles.centerState}>
      <Text style={[styles.stateTitle, { color: colors.foreground }]}>
        {isArabic ? 'تعذر التحقق من الحساب' : 'Could not verify your account'}
      </Text>
      <Text style={[styles.stateText, { color: colors.mutedForeground }]}>
        {isArabic
          ? 'تحقق من الاتصال ثم أعد المحاولة.'
          : 'Check your connection and try again.'}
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
  ) : !canRequest ? (
    <View style={styles.centerState}>
      <View style={[styles.stateIcon, { backgroundColor: colors.secondary }]}>
        <MaterialCommunityIcons name="shield-lock-outline" size={28} color={colors.foreground} />
      </View>
      <Text style={[styles.stateTitle, { color: colors.foreground, writingDirection}]}>
        {account?.accountType === 'merchant' || account?.accountType === 'pharmacist'
          ? isArabic
            ? 'حسابك المهني غير معتمد بعد'
            : 'Your professional account is not approved yet'
          : isArabic
            ? 'الميزة مخصصة للتجار والصيادلة المعتمدين'
            : 'This feature is for approved merchants and pharmacists'}
      </Text>
      <Text style={[styles.stateText, { color: colors.mutedForeground, writingDirection }]}>
        {account?.accountType === 'merchant' || account?.accountType === 'pharmacist'
          ? isArabic
            ? 'ستتمكن من إرسال طلب عرض السعر بعد اعتماد الحساب.'
            : 'You can submit a quotation request after your account is approved.'
          : isArabic
            ? 'يمكنك التسجيل كحساب مهني من صفحة التسجيل.'
            : 'You can register as a professional from the registration page.'}
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={() =>
          router.push(
            account?.accountType === 'merchant' || account?.accountType === 'pharmacist'
              ? '/account-verification-status'
              : '/professional-registration',
          )
        }
        style={[styles.secondaryButton, { borderColor: colors.border }]}
      >
        <Text style={[styles.secondaryButtonText, { color: colors.foreground }]}>
          {account?.accountType === 'merchant' || account?.accountType === 'pharmacist'
            ? isArabic
              ? 'عرض حالة الاعتماد'
              : 'View verification status'
            : isArabic
              ? 'التسجيل المهني'
              : 'Professional registration'}
        </Text>
      </Pressable>
    </View>
  ) : (
    <>
      {intro}
      {panel(
        isArabic ? 'المنتجات المطلوبة' : 'Requested products',
        <>
          <View style={[styles.searchWrap, { flexDirection: direction, backgroundColor: colors.muted, borderColor: colors.border }]}>
            <MaterialCommunityIcons name="magnify" size={20} color={colors.mutedForeground} />
            <TextInput
              ref={searchInputRef}
              accessibilityLabel={isArabic ? 'ابحث لإضافة منتج للعرض' : 'Search products to add'}
              onChangeText={setSearch}
              placeholder={isArabic ? 'ابحث لإضافة منتج للعرض…' : 'Search products to add…'}
              placeholderTextColor={colors.mutedForeground}
              returnKeyType="search"
              style={[styles.searchInput, { color: colors.foreground, textAlign: isArabic ? 'right' : 'left', writingDirection }]}
              testID="quotation-product-search"
              value={search}
            />
            {searchQuery.isFetching ? <ActivityIndicator size="small" color={colors.primary} /> : null}
          </View>
          {searchQuery.isError ? (
            <View style={styles.inlineState}>
              <Text style={[styles.inlineText, { color: colors.destructive }]}>
                {isArabic ? 'تعذر تحميل المنتجات.' : 'Could not load products.'}
              </Text>
              <Pressable onPress={() => void searchQuery.refetch()} testID="quotation-search-retry">
                <Text style={[styles.linkText, { color: colors.foreground }]}>
                  {isArabic ? 'إعادة المحاولة' : 'Retry'}
                </Text>
              </Pressable>
            </View>
          ) : searchQuery.isPending ? (
            <View style={styles.inlineState}>
              <ActivityIndicator color={colors.primary} />
              <Text style={[styles.inlineText, { color: colors.mutedForeground }]}>
                {isArabic ? 'جارٍ تحميل المنتجات…' : 'Loading products…'}
              </Text>
            </View>
          ) : quoteableProducts.length ? (
            <View style={styles.searchResults}>
              {quoteableProducts.map((product) => {
                const alreadyAdded = selectedProducts.some((item) => item.id === product.id);
                const image = resolveCatalogImage(product.images[0]?.imageRef);
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ disabled: alreadyAdded }}
                    disabled={alreadyAdded}
                    key={product.id}
                    onPress={() => addProduct(product)}
                    style={[styles.searchResult, { flexDirection: direction, borderColor: colors.border, opacity: alreadyAdded ? 0.58 : 1 }]}
                    testID={`quotation-add-product-${product.id}`}
                  >
                    {image ? (
                      <Image source={image} resizeMode="cover" style={styles.resultImage} />
                    ) : (
                      <View style={[styles.resultImage, styles.imageFallback, { backgroundColor: colors.secondary }]}>
                        <MaterialCommunityIcons name="hexagon-outline" size={24} color={colors.mutedForeground} />
                      </View>
                    )}
                    <View style={[styles.resultCopy, { alignItems: isArabic ? 'flex-end' : 'flex-start' }]}>
                      <Text numberOfLines={1} style={[styles.productName, { color: colors.foreground, writingDirection }]}>
                        {productName(product)}
                      </Text>
                      <Text style={[styles.productMeta, { color: colors.mutedForeground }]}>
                        {productWeight(product)}
                      </Text>
                    </View>
                    <MaterialCommunityIcons
                      name={alreadyAdded ? 'check-circle' : 'plus-circle-outline'}
                      size={23}
                      color={alreadyAdded ? colors.successForeground : colors.foreground}
                    />
                  </Pressable>
                );
              })}
            </View>
          ) : (
            <View style={styles.inlineState}>
              <MaterialCommunityIcons name="package-variant-closed" size={25} color={colors.mutedForeground} />
              <Text style={[styles.inlineText, { color: colors.mutedForeground, textAlign: 'center', writingDirection }]}>
                {debouncedSearch
                  ? isArabic
                    ? 'لا توجد منتجات مطابقة للبحث.'
                    : 'No products match this search.'
                  : isArabic
                    ? 'المنتجات غير متاحة حاليًا لطلب عرض السعر.'
                    : 'No products are currently available for quotation.'}
              </Text>
            </View>
          )}
          {selectedProducts.length ? (
            <View style={styles.selectedList}>
              {selectedProducts.map((product) => {
                const image = resolveCatalogImage(product.images[0]?.imageRef);
                const quantity = quantities[product.id] ?? 1;
                return (
                  <View
                    key={product.id}
                    style={[styles.selectedCard, { flexDirection: direction, borderColor: colors.border, backgroundColor: colors.background }]}
                  >
                    <View style={[styles.quantitySide, { alignItems: isArabic ? 'flex-end' : 'flex-start' }]}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={isArabic ? 'إزالة المنتج' : 'Remove product'}
                        onPress={() => removeProduct(product.id)}
                        style={styles.removeButton}
                        testID={`quotation-remove-${product.id}`}
                      >
                        <MaterialCommunityIcons name="close" size={20} color={colors.destructive} />
                      </Pressable>
                      <Text style={[styles.quantityLabel, { color: colors.mutedForeground }]}>
                        {isArabic ? 'الكمية المطلوبة' : 'Requested quantity'}
                      </Text>
                      <View style={[styles.quantityControl, { borderColor: colors.border, flexDirection: 'row' }]}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={isArabic ? 'تقليل الكمية' : 'Decrease quantity'}
                          disabled={quantity <= 1}
                          onPress={() => changeQuantity(product.id, -1)}
                          style={[styles.quantityButton, { backgroundColor: colors.muted, opacity: quantity <= 1 ? 0.45 : 1 }]}
                          testID={`quotation-quantity-minus-${product.id}`}
                        >
                          <MaterialCommunityIcons name="minus" size={16} color={colors.foreground} />
                        </Pressable>
                        <Text accessibilityLabel={`${quantity}`} style={[styles.quantityValue, { color: colors.foreground }]} testID={`quotation-quantity-${product.id}`}>
                          {quantity.toLocaleString(isArabic ? 'ar-SY-u-nu-latn' : 'en')}
                        </Text>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={isArabic ? 'زيادة الكمية' : 'Increase quantity'}
                          disabled={quantity >= MAX_QUANTITY}
                          onPress={() => changeQuantity(product.id, 1)}
                          style={[styles.quantityButton, { backgroundColor: colors.muted, opacity: quantity >= MAX_QUANTITY ? 0.45 : 1 }]}
                          testID={`quotation-quantity-plus-${product.id}`}
                        >
                          <MaterialCommunityIcons name="plus" size={16} color={colors.foreground} />
                        </Pressable>
                      </View>
                    </View>
                    <View style={[styles.selectedProductCopy, { alignItems: isArabic ? 'flex-end' : 'flex-start' }]}>
                      <Text numberOfLines={2} style={[styles.productName, { color: colors.foreground, textAlign: isArabic ? 'right' : 'left', writingDirection }]}>
                        {productName(product)}
                      </Text>
                      <Text style={[styles.productMeta, { color: colors.mutedForeground }]}>
                        {productWeight(product)}
                      </Text>
                    </View>
                    {image ? (
                      <Image source={image} resizeMode="cover" style={styles.selectedImage} />
                    ) : (
                      <View style={[styles.selectedImage, styles.imageFallback, { backgroundColor: colors.secondary }]}>
                        <MaterialCommunityIcons name="hexagon-outline" size={25} color={colors.mutedForeground} />
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          ) : (
            <Text style={[styles.emptySelection, { color: colors.mutedForeground, textAlign: isArabic ? 'right' : 'left', writingDirection }]}>
              {isArabic ? 'لم تتم إضافة منتجات بعد.' : 'No products have been added yet.'}
            </Text>
          )}
        </>,
        'basket-outline',
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isArabic ? 'إضافة منتج آخر' : 'Add another product'}
          onPress={() => searchInputRef.current?.focus()}
          style={[styles.addProductAction, { flexDirection: direction }]}
          testID="quotation-add-product-action"
        >
          <MaterialCommunityIcons
            name="plus-circle-outline"
            size={17}
            color={colors.foreground}
          />
          <Text style={[styles.addProductActionText, { color: colors.foreground }]}>
            {isArabic ? 'إضافة منتج آخر' : 'Add product'}
          </Text>
        </Pressable>,
      )}
      {panel(
        isArabic ? 'معلومات التوصيل' : 'Delivery information',
        <>
          <View style={styles.field}>
            {fieldLabel(isArabic ? 'مدينة التوصيل' : 'Delivery city')}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={selectedCity ? (isArabic ? selectedCity.ar : selectedCity.en) : isArabic ? 'اختر مدينة التوصيل' : 'Choose delivery city'}
              onPress={() => {
                setCityPickerOpen(true);
                setCitySearch('');
              }}
              style={[styles.selectInput, { flexDirection: direction, backgroundColor: colors.card, borderColor: colors.input }]}
              testID="quotation-city-picker"
            >
              <MaterialCommunityIcons name="chevron-down" size={20} color={colors.mutedForeground} />
              <Text style={[styles.selectText, { color: selectedCity ? colors.foreground : colors.mutedForeground, writingDirection }]}>
                {selectedCity
                  ? isArabic
                    ? selectedCity.ar
                    : selectedCity.en
                  : isArabic
                    ? 'اختر المدينة'
                    : 'Choose a city'}
              </Text>
            </Pressable>
          </View>
          <View style={styles.field}>
            {fieldLabel(isArabic ? 'عنوان التوصيل' : 'Delivery address')}
            <TextInput
              accessibilityLabel={isArabic ? 'عنوان التوصيل' : 'Delivery address'}
              maxLength={500}
              onChangeText={setDeliveryAddress}
              placeholder={isArabic ? 'المنطقة، الشارع، ورقم البناء' : 'Area, street, and building number'}
              placeholderTextColor={colors.mutedForeground}
              style={inputStyle}
              testID="quotation-delivery-address"
              value={deliveryAddress}
            />
          </View>
          <View style={styles.field}>
            {fieldLabel(isArabic ? 'ملاحظات التوصيل (اختياري)' : 'Delivery notes (optional)')}
            <TextInput
              accessibilityLabel={isArabic ? 'ملاحظات التوصيل' : 'Delivery notes'}
              maxLength={MAX_DELIVERY_NOTES}
              multiline
              onChangeText={setDeliveryNotes}
              placeholder={isArabic ? 'أوقات الاستلام المناسبة أو تعليمات الشحن' : 'Preferred delivery times or shipping instructions'}
              placeholderTextColor={colors.mutedForeground}
              style={[inputStyle, styles.multilineInput]}
              testID="quotation-delivery-notes"
              value={deliveryNotes}
            />
            <Text style={[styles.charCount, { color: colors.mutedForeground, textAlign: isArabic ? 'left' : 'right' }]}>
              {deliveryNotes.length}/{MAX_DELIVERY_NOTES}
            </Text>
          </View>
        </>,
        'map-marker-outline',
      )}
      {panel(
        isArabic ? 'متطلبات وملاحظات إضافية' : 'Additional requirements and notes',
        <View style={styles.field}>
          <TextInput
            accessibilityLabel={isArabic ? 'متطلبات وملاحظات إضافية' : 'Additional requirements'}
            maxLength={MAX_REQUIREMENTS}
            multiline
            onChangeText={setAdditionalRequirements}
            placeholder={isArabic ? 'تفضيلات التغليف، مواعيد التوريد الدورية، أو أي متطلبات خاصة…' : 'Packaging preferences, recurring supply schedules, or other requirements…'}
            placeholderTextColor={colors.mutedForeground}
            style={[inputStyle, styles.multilineInput]}
            testID="quotation-additional-requirements"
            value={additionalRequirements}
          />
          <Text style={[styles.charCount, { color: colors.mutedForeground, textAlign: isArabic ? 'left' : 'right' }]}>
            {additionalRequirements.length}/{MAX_REQUIREMENTS}
          </Text>
        </View>,
        'note-text-outline',
      )}
      <View style={[styles.summary, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
        <Text style={[styles.summaryTitle, { color: colors.foreground, textAlign: isArabic ? 'right' : 'left' }]}>
          {isArabic ? 'ملخص الطلب' : 'Request summary'}
        </Text>
        <View style={[styles.summaryRow, { flexDirection: direction }]}>
          <Text style={[styles.summaryLabel, { color: colors.foreground }]}>
            {isArabic ? 'عدد المنتجات المختارة' : 'Selected products'}
          </Text>
          <Text style={[styles.summaryValue, { color: colors.foreground }]}>
            {`${selectedProducts.length.toLocaleString(isArabic ? 'ar-SY-u-nu-latn' : 'en')} ${
              isArabic
                ? 'منتج'
                : selectedProducts.length === 1
                  ? 'product'
                  : 'products'
            }`}
          </Text>
        </View>
        <View style={[styles.summaryRow, { flexDirection: direction }]}>
          <Text style={[styles.summaryLabel, { color: colors.foreground }]}>
            {isArabic ? 'إجمالي الكميات المطلوبة' : 'Total quantity'}
          </Text>
          <Text style={[styles.summaryValue, { color: colors.foreground }]}>
            {`${totalQuantity.toLocaleString(isArabic ? 'ar-SY-u-nu-latn' : 'en')} ${
              isArabic
                ? 'عبوة'
                : totalQuantity === 1
                  ? 'unit'
                  : 'units'
            }`}
          </Text>
        </View>
        <View style={[styles.summaryDivider, { backgroundColor: colors.border }]} />
        <Text style={[styles.summaryFootnote, { color: colors.mutedForeground, textAlign: isArabic ? 'right' : 'left', writingDirection }]}>
          {isArabic
            ? 'يتم تحديد السعر النهائي وشروط التوريد من قبل إدارة عسل إسراء الملكي بعد مراجعة الكميات.'
            : 'Esraa Royal Honey will determine final pricing and supply terms after reviewing the quantities.'}
        </Text>
      </View>
      {formError ? (
        <View style={[styles.errorNotice, { backgroundColor: colors.destructive, borderColor: colors.border }]}>
          <MaterialCommunityIcons name="alert-circle-outline" size={19} color={colors.destructiveForeground} />
          <Text style={[styles.errorText, { color: colors.destructiveForeground, writingDirection }]}>{formError}</Text>
        </View>
      ) : null}
      {submittedReference ? (
        <View style={[styles.successNotice, { backgroundColor: colors.success, borderColor: colors.border }]}>
          <MaterialCommunityIcons name="check-circle-outline" size={22} color={colors.successForeground} />
          <View style={styles.successCopy}>
            <Text style={[styles.successTitle, { color: colors.successForeground, writingDirection }]}>
              {isArabic ? 'تم حفظ طلب عرض السعر' : 'Quotation request saved'}
            </Text>
            <Text style={[styles.successText, { color: colors.successForeground, writingDirection }]}>
              {isArabic ? 'رقم الطلب:' : 'Request reference:'} {submittedReference}
            </Text>
            <Text style={[styles.successText, { color: colors.successForeground, writingDirection }]}>
              {isArabic ? 'الحالة: قيد المراجعة' : 'Status: Pending Review'}
            </Text>
          </View>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: createMutation.isPending }}
          disabled={createMutation.isPending}
          onPress={() => void submitRequest()}
          style={[styles.primaryButton, { backgroundColor: colors.foreground, opacity: createMutation.isPending ? 0.7 : 1 }]}
          testID="quotation-submit"
        >
          {createMutation.isPending ? <ActivityIndicator color={colors.card} /> : null}
          <Text style={[styles.primaryButtonText, { color: colors.card }]}>
            {createMutation.isPending
              ? isArabic
                ? 'جارٍ إرسال الطلب…'
                : 'Submitting…'
              : isArabic
                ? 'إرسال طلب عرض السعر'
                : 'Submit quotation request'}
          </Text>
        </Pressable>
      )}
      {submittedReference ? (
        <View style={{ gap: 10 }}>
          {submittedId ? (
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                router.push({
                  pathname: '/quotation-details',
                  params: { id: submittedId, lang: locale },
                })
              }
              style={[styles.primaryButton, { backgroundColor: colors.foreground }]}
              testID="quotation-view-details"
            >
              <Text style={[styles.primaryButtonText, { color: colors.card }]}>
                {isArabic ? 'عرض تفاصيل الطلب' : 'View quotation details'}
              </Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            onPress={startNewRequest}
            style={[styles.secondaryButton, { borderColor: colors.border }]}
            testID="quotation-new-request"
          >
            <Text style={[styles.secondaryButtonText, { color: colors.foreground }]}>
              {isArabic ? 'إنشاء طلب جديد' : 'Create another request'}
            </Text>
          </Pressable>
        </View>
      ) : (
        <Text style={[styles.submitHint, { color: colors.mutedForeground, textAlign: 'center', writingDirection }]}>
          {isArabic
            ? 'سيتم مراجعة طلبك وإرسال عرض السعر بعد دراسة الكميات والتفاصيل.'
            : 'The team will review your request and send a quotation after assessing the quantities and details.'}
        </Text>
      )}
    </>
  );

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={colors.background === '#211912' ? 'light-content' : 'dark-content'} />
      {topBar}
      <KeyboardAwareScrollViewCompat
        contentContainerStyle={[
          styles.scrollContent,
          { width: cardWidth, paddingBottom: Math.max(bottomInset, 24) },
        ]}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        style={styles.scroll}
        testID="quotation-scroll"
      >
        {body}
      </KeyboardAwareScrollViewCompat>
      <Modal
        animationType="slide"
        onRequestClose={() => setCityPickerOpen(false)}
        transparent
        visible={cityPickerOpen}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.cityModal, { backgroundColor: colors.card, borderColor: colors.border, width: cardWidth }]}>
            <View style={[styles.modalHeading, { flexDirection: direction }]}>
              <Text style={[styles.modalTitle, { color: colors.foreground }]}>
                {isArabic ? 'اختر مدينة التوصيل' : 'Choose delivery city'}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={isArabic ? 'إغلاق' : 'Close'}
                onPress={() => setCityPickerOpen(false)}
                style={styles.modalClose}
              >
                <MaterialCommunityIcons name="close" size={22} color={colors.foreground} />
              </Pressable>
            </View>
            <View style={[styles.searchWrap, { flexDirection: direction, backgroundColor: colors.muted, borderColor: colors.border }]}>
              <MaterialCommunityIcons name="magnify" size={20} color={colors.mutedForeground} />
              <TextInput
                accessibilityLabel={isArabic ? 'ابحث عن مدينة' : 'Search cities'}
                onChangeText={setCitySearch}
                placeholder={isArabic ? 'ابحث عن مدينة سورية…' : 'Search Syrian cities…'}
                placeholderTextColor={colors.mutedForeground}
                style={[styles.searchInput, { color: colors.foreground, textAlign: isArabic ? 'right' : 'left', writingDirection }]}
                value={citySearch}
              />
            </View>
            <KeyboardAwareScrollViewCompat
              contentContainerStyle={styles.cityList}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {filteredCities.map((city) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: city.code === cityCode }}
                  key={city.code}
                  onPress={() => {
                    setCityCode(city.code);
                    setCityPickerOpen(false);
                    setFormError(null);
                  }}
                  style={[styles.cityOption, { flexDirection: direction, borderBottomColor: colors.border }]}
                >
                  <Text style={[styles.cityOptionText, { color: colors.foreground, writingDirection }]}>
                    {isArabic ? city.ar : city.en}
                  </Text>
                  {city.code === cityCode ? (
                    <MaterialCommunityIcons name="check" size={19} color={colors.primary} />
                  ) : null}
                </Pressable>
              ))}
              {!filteredCities.length ? (
                <Text style={[styles.inlineText, { color: colors.mutedForeground, textAlign: 'center' }]}>
                  {isArabic ? 'لا توجد مدينة مطابقة.' : 'No matching city.'}
                </Text>
              ) : null}
            </KeyboardAwareScrollViewCompat>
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
  headerTitleWrap: { flex: 1, gap: 1, paddingHorizontal: 10 },
  headerTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 19 },
  headerSubtitle: { fontFamily: 'Cairo_400Regular', fontSize: 12 },
  approvedBadge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  approvedBadgeText: { fontFamily: 'Cairo_600SemiBold', fontSize: 12 },
  headerSpacer: { width: 46 },
  backButton: {
    width: 46,
    height: 46,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { flex: 1, width: '100%' },
  scrollContent: { alignSelf: 'center', gap: 16, paddingHorizontal: 0, paddingTop: 14 },
  intro: { fontFamily: 'Cairo_400Regular', fontSize: 14, lineHeight: 23, paddingHorizontal: 4 },
  panel: {
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 16,
    gap: 14,
    shadowColor: '#4A2C1A',
    shadowOpacity: 0.035,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 1,
  },
  panelHeading: { alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 28 },
  panelTitleGroup: { alignItems: 'center', gap: 8, flexShrink: 1 },
  panelTitle: { fontFamily: 'Cairo_700Bold', fontSize: 17 },
  addProductAction: { alignItems: 'center', gap: 5, paddingVertical: 4, paddingHorizontal: 4 },
  addProductActionText: { fontFamily: 'Cairo_600SemiBold', fontSize: 12 },
  searchWrap: {
    minHeight: 48,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 15,
    paddingHorizontal: 14,
    alignItems: 'center',
    gap: 10,
  },
  searchInput: { flex: 1, minHeight: 46, fontFamily: 'Cairo_400Regular', fontSize: 14, paddingVertical: 8 },
  searchResults: { gap: 8 },
  searchResult: {
    minHeight: 66,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 15,
    padding: 8,
    alignItems: 'center',
    gap: 10,
  },
  resultImage: { width: 48, height: 48, borderRadius: 11 },
  resultCopy: { flex: 1, gap: 2 },
  productName: { fontFamily: 'Cairo_600SemiBold', fontSize: 14 },
  productMeta: { fontFamily: 'Cairo_400Regular', fontSize: 12 },
  imageFallback: { alignItems: 'center', justifyContent: 'center' },
  inlineState: { minHeight: 60, alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 12 },
  inlineText: { fontFamily: 'Cairo_400Regular', fontSize: 13, lineHeight: 20 },
  linkText: { fontFamily: 'Cairo_600SemiBold', fontSize: 13, textDecorationLine: 'underline' },
  selectedList: { gap: 10 },
  selectedCard: {
    minHeight: 108,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    padding: 10,
    gap: 8,
  },
  quantitySide: { minWidth: 105, gap: 7, alignSelf: 'stretch', justifyContent: 'center' },
  removeButton: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  quantityLabel: { fontFamily: 'Cairo_400Regular', fontSize: 11 },
  quantityControl: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    minHeight: 34,
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 3,
    gap: 4,
  },
  quantityButton: { width: 26, height: 26, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  quantityValue: { minWidth: 26, textAlign: 'center', fontFamily: 'Cairo_600SemiBold', fontSize: 13 },
  selectedProductCopy: { flex: 1, gap: 3 },
  selectedImage: { width: 58, height: 58, borderRadius: 12 },
  emptySelection: { fontFamily: 'Cairo_400Regular', fontSize: 13, paddingVertical: 2 },
  field: { gap: 6 },
  fieldLabel: { fontFamily: 'Cairo_600SemiBold', fontSize: 13 },
  input: {
    minHeight: 48,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontFamily: 'Cairo_400Regular',
    fontSize: 14,
  },
  multilineInput: { minHeight: 88, textAlignVertical: 'top' },
  charCount: { fontFamily: 'Cairo_400Regular', fontSize: 11 },
  selectInput: {
    minHeight: 48,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    paddingHorizontal: 13,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectText: { flex: 1, fontFamily: 'Cairo_400Regular', fontSize: 14, textAlign: 'right' },
  summary: { borderRadius: 24, borderWidth: StyleSheet.hairlineWidth, padding: 17, gap: 9 },
  summaryTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 17, marginBottom: 2 },
  summaryRow: { justifyContent: 'space-between', gap: 12 },
  summaryLabel: { fontFamily: 'Cairo_400Regular', fontSize: 13 },
  summaryValue: { fontFamily: 'Cairo_600SemiBold', fontSize: 13 },
  summaryDivider: { height: StyleSheet.hairlineWidth, marginVertical: 2 },
  summaryFootnote: { fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 19 },
  primaryButton: {
    minHeight: 52,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 9,
    paddingHorizontal: 16,
  },
  primaryButtonText: { fontFamily: 'Cairo_700Bold', fontSize: 15 },
  secondaryButton: {
    minHeight: 48,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  secondaryButtonText: { fontFamily: 'Cairo_600SemiBold', fontSize: 14 },
  submitHint: { fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 18, paddingHorizontal: 10 },
  errorNotice: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 15, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  errorText: { flex: 1, fontFamily: 'Cairo_500Medium', fontSize: 13, lineHeight: 19 },
  successNotice: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  successCopy: { flex: 1, gap: 3 },
  successTitle: { fontFamily: 'Cairo_700Bold', fontSize: 15 },
  successText: { fontFamily: 'Cairo_400Regular', fontSize: 13 },
  centerState: { minHeight: 420, alignItems: 'center', justifyContent: 'center', gap: 14, paddingHorizontal: 20 },
  stateIcon: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  stateTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 16, textAlign: 'center' },
  stateText: { fontFamily: 'Cairo_400Regular', fontSize: 13, lineHeight: 21, textAlign: 'center' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(20, 14, 8, 0.45)', justifyContent: 'flex-end', alignItems: 'center' },
  cityModal: { maxHeight: '80%', minHeight: 360, borderWidth: StyleSheet.hairlineWidth, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 18, gap: 14 },
  modalHeading: { justifyContent: 'space-between', alignItems: 'center' },
  modalTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 17 },
  modalClose: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  cityList: { paddingBottom: 20 },
  cityOption: { minHeight: 48, justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, paddingHorizontal: 4 },
  cityOptionText: { fontFamily: 'Cairo_500Medium', fontSize: 14 },
});
