import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type {
  CheckoutSummary,
  DeliveryAddress,
} from '@workspace/api-client-react';
import {
  formatSypAmount,
  parseSypMinorUnits,
  type CartResult,
} from '@workspace/api-client-react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { resolveCatalogImage } from '@/lib/guestHomeCatalog';

type Props = {
  locale: 'ar' | 'en';
  authenticated: boolean;
  isLoading: boolean;
  error: string | null;
  summary: CheckoutSummary | null;
  guestCart: CartResult | null;
  selectedAddressId: string | null;
  selectedDeliveryCode: string | null;
  selectedPickupLocationId: string | null;
  selectedPaymentCode: string | null;
  acceptPriceChanges: boolean;
  isSubmitting: boolean;
  submitError: string | null;
  onBack: () => void;
  onRetry: () => void;
  onSignIn: () => void;
  onAddAddress: () => void;
  onChangeAddress: () => void;
  onEditAddress: (address: DeliveryAddress) => void;
  onEditDelivery: () => void;
  onEditPayment: () => void;
  onAcceptPriceChanges: (accepted: boolean) => void;
  onConfirm: () => void;
};

const copy = {
  ar: {
    title: 'مراجعة الطلب',
    notice: 'بيانات نموذجية للعرض؛ تُحدّث الأسعار النهائية من الخادم عند الإرسال.',
    address: 'عنوان التوصيل',
    editAddress: 'تعديل',
    changeAddress: 'تغيير',
    addAddress: 'إضافة عنوان',
    chooseAddress: 'اختر عنوانًا',
    noAddress: 'اختر عنوان توصيل قبل تأكيد الطلب.',
    delivery: 'طريقة التوصيل',
    payment: 'طريقة الدفع',
    edit: 'تعديل',
    unavailable: 'غير متاحة',
    products: 'المنتجات المطلوبة',
    quantity: 'الكمية',
    unitPrice: 'سعر الوحدة',
    lineTotal: 'الإجمالي',
    priceUnavailable: 'السعر غير متاح',
    sample: 'عينة بيانات',
    invoice: 'ملخص الفاتورة',
    subtotal: 'المجموع الفرعي',
    deliveryFee: 'رسوم التوصيل',
    directDistance: 'المسافة المباشرة (خط مستقيم، لا مسافة الطريق)',
    discount: 'الخصم',
    total: 'الإجمالي النهائي',
    pending: 'يُحدد بعد الإعداد',
    blockersTitle: 'متطلبات لم تكتمل',
    EMPTY_CART: 'أضف منتجات إلى السلة أولًا.',
    ACCOUNT_INACTIVE: 'حالة الحساب لا تسمح بتأكيد الطلب الآن.',
    NO_ADDRESS: 'أضف عنوان توصيل محفوظًا.',
    NO_DELIVERY_METHOD: 'طرق التوصيل لم يتم إعدادها بعد.',
    NO_PAYMENT_METHOD: 'خيارات الدفع لم يتم إعدادها بعد.',
    SAMPLE_PRODUCT: 'تحتوي السلة على منتج عينة لا يمكن طلبه.',
    PRICE_UNVERIFIED: 'عملة سعر أحد المنتجات غير مؤكدة.',
    PRICE_UNAVAILABLE: 'سعر أحد المنتجات غير متاح.',
    PRICE_CHANGED: 'تغير سعر منتج. راجع السعر الحالي قبل المتابعة.',
    STOCK_UNKNOWN: 'مخزون أحد المنتجات غير مؤكد.',
    OUT_OF_STOCK: 'أحد المنتجات غير متوفر.',
    INSUFFICIENT_STOCK: 'كمية أحد المنتجات تتجاوز المخزون المتاح.',
    PRODUCT_UNAVAILABLE: 'أحد المنتجات لم يعد متاحًا.',
    acceptPrice: 'أوافق على متابعة الطلب بالسعر الحالي المعروض.',
    signIn: 'سجّل الدخول للمتابعة',
    signInNote: 'يلزم تسجيل الدخول قبل إرسال الطلب.',
    confirm: 'تأكيد الطلب',
    confirming: 'جارٍ تأكيد الطلب',
    blocked: 'لا يمكن تأكيد الطلب الآن',
    loading: 'جارٍ تحميل تفاصيل الطلب',
    retry: 'إعادة المحاولة',
    loadError: 'تعذر تحميل بيانات إتمام الطلب.',
    orderError: 'تعذر إنشاء الطلب. راجع البيانات وحاول مرة أخرى.',
    empty: 'السلة فارغة',
    reviewInCart: 'أضف المنتجات من صفحة السلة للمتابعة.',
  },
  en: {
    title: 'Review order',
    notice: 'Sample display data; the server confirms final prices when the order is submitted.',
    address: 'Delivery address',
    editAddress: 'Edit',
    changeAddress: 'Change',
    addAddress: 'Add address',
    chooseAddress: 'Choose address',
    noAddress: 'Choose a delivery address before confirming.',
    delivery: 'Delivery method',
    payment: 'Payment method',
    edit: 'Edit',
    unavailable: 'Unavailable',
    products: 'Items in this order',
    quantity: 'Qty',
    unitPrice: 'Unit price',
    lineTotal: 'Line total',
    priceUnavailable: 'Price unavailable',
    sample: 'Sample data',
    invoice: 'Order totals',
    subtotal: 'Subtotal',
    deliveryFee: 'Delivery fee',
    directDistance: 'Direct-line distance (not driving distance)',
    discount: 'Discount',
    total: 'Final total',
    pending: 'Pending setup',
    blockersTitle: 'Requirements not met',
    EMPTY_CART: 'Add products to your cart first.',
    ACCOUNT_INACTIVE: 'This account cannot confirm an order right now.',
    NO_ADDRESS: 'Add a saved delivery address.',
    NO_DELIVERY_METHOD: 'Delivery methods have not been configured.',
    NO_PAYMENT_METHOD: 'Payment options have not been configured.',
    SAMPLE_PRODUCT: 'The cart contains a sample product that cannot be ordered.',
    PRICE_UNVERIFIED: 'A product price currency is unverified.',
    PRICE_UNAVAILABLE: 'A product price is unavailable.',
    PRICE_CHANGED: 'A product price changed. Review it before continuing.',
    STOCK_UNKNOWN: 'Stock for a product is unconfirmed.',
    OUT_OF_STOCK: 'A product is unavailable.',
    INSUFFICIENT_STOCK: 'A product quantity exceeds available stock.',
    PRODUCT_UNAVAILABLE: 'A product is no longer available.',
    acceptPrice: 'I agree to continue with the currently displayed prices.',
    signIn: 'Sign in to continue',
    signInNote: 'Sign in is required before submitting an order.',
    confirm: 'Confirm order',
    confirming: 'Confirming order',
    blocked: 'Order confirmation is unavailable',
    loading: 'Loading order details',
    retry: 'Try again',
    loadError: 'Checkout details could not be loaded.',
    orderError: 'The order could not be created. Review the details and try again.',
    empty: 'Your cart is empty',
    reviewInCart: 'Add products from the cart page to continue.',
  },
} as const;

function displayAmount(value: string | null | undefined, locale: 'ar' | 'en') {
  return value === null || value === undefined ? null : formatSypAmount(value, locale);
}

export function CheckoutScreenView({
  locale,
  authenticated,
  isLoading,
  error,
  summary,
  guestCart,
  selectedAddressId,
  selectedDeliveryCode,
  selectedPickupLocationId,
  selectedPaymentCode,
  acceptPriceChanges,
  isSubmitting,
  submitError,
  onBack,
  onRetry,
  onSignIn,
  onAddAddress,
  onChangeAddress,
  onEditAddress,
  onEditDelivery,
  onEditPayment,
  onAcceptPriceChanges,
  onConfirm,
}: Props) {
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const isArabic = locale === 'ar';
  const direction = isArabic ? 'row-reverse' : 'row';
  const textDirection = isArabic ? 'rtl' : 'ltr';
  const text = copy[locale];
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const cart = authenticated ? summary?.cart ?? null : guestCart;
  const addresses = summary?.addresses ?? [];
  const activeAddress =
    addresses.find((address) => address.id === selectedAddressId) ?? null;
  const activeDelivery =
    summary?.deliveryMethods.find(
      (method) =>
        method.code === selectedDeliveryCode && method.isAvailable,
    ) ?? null;
  const activePayment =
    summary?.paymentMethods.find((method) => method.code === selectedPaymentCode) ??
    null;
  const blockers = summary?.blockers ?? [];
  const nonPriceBlockers = blockers.filter((code) => code !== 'PRICE_CHANGED');
  const priceChangeNeedsConsent =
    blockers.includes('PRICE_CHANGED') && !acceptPriceChanges;
  const isCurrencyVerified = cart?.currencyCode === 'SYP';
  const discountValue = cart?.discountSyp ?? null;
  const discountMinor =
    discountValue === null ? null : parseSypMinorUnits(discountValue);
  const hasApplicableDiscount = discountMinor !== null && discountMinor > 0n;
  const estimatedTotalSyp = isCurrencyVerified
    ? activeDelivery?.estimatedTotalSyp ?? null
    : null;
  const hasIllustrativeData = Boolean(
    cart?.items.some(
      (item) =>
        item.isSample ||
        item.priceChanged ||
        item.unitPriceSyp === null ||
        item.lineTotalSyp === null ||
        item.issueCodes.includes('PRICE_UNVERIFIED') ||
        item.issueCodes.includes('PRICE_UNAVAILABLE'),
    ),
  );
  const pickupSelected =
    activeDelivery?.kind !== 'pickup' ||
    Boolean(
      activeDelivery.pickupLocations.some(
        (location) => location.id === selectedPickupLocationId,
      ),
    );
  const canSubmit =
    authenticated &&
    Boolean(summary) &&
    nonPriceBlockers.length === 0 &&
    !priceChangeNeedsConsent &&
    Boolean(activeAddress && activeDelivery && activePayment) &&
    pickupSelected &&
    !isSubmitting;
  const bottomInset =
    Platform.OS === 'web'
      ? Math.max(insets.bottom, 34)
      : Math.max(insets.bottom, 8);
  const amountOrPending = (value: string | null) =>
    isCurrencyVerified && value !== null
      ? displayAmount(value, locale)
      : text.pending;
  const blockerCopy = (code: keyof typeof text) => text[code] as string;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          {
            borderBottomColor: colors.border,
            paddingTop:
              Platform.OS === 'web'
                ? Math.max(insets.top, 67)
                : Math.max(insets.top, 8),
            flexDirection: direction,
          },
        ]}
      >
        <Pressable
          accessibilityLabel={isArabic ? 'رجوع' : 'Back'}
          accessibilityRole="button"
          onPress={onBack}
          style={[
            styles.headerButton,
            { borderColor: colors.border, backgroundColor: colors.card },
          ]}
          testID="checkout-back"
        >
          <MaterialCommunityIcons
            name={isArabic ? 'arrow-right' : 'arrow-left'}
            size={20}
            color={colors.foreground}
          />
        </Pressable>
        <Text
          accessibilityRole="header"
          style={[
            styles.headerTitle,
            { color: colors.foreground, writingDirection: textDirection },
          ]}
        >
          {text.title}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      {isLoading ? (
        <View style={styles.stateWrap} accessibilityRole="progressbar">
          <ActivityIndicator color={colors.primary} size="large" />
          <Text style={[styles.stateText, { color: colors.mutedForeground }]}>
            {text.loading}
          </Text>
        </View>
      ) : error ? (
        <View style={styles.stateWrap}>
          <MaterialCommunityIcons
            name="cloud-alert-outline"
            size={34}
            color={colors.primary}
          />
          <Text style={[styles.stateTitle, { color: colors.foreground }]}>
            {text.loadError}
          </Text>
          <Text style={[styles.stateText, { color: colors.mutedForeground }]}>
            {error}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={onRetry}
            style={[styles.retryButton, { backgroundColor: colors.foreground }]}
            testID="checkout-retry"
          >
            <Text style={[styles.retryText, { color: colors.card }]}>
              {text.retry}
            </Text>
          </Pressable>
        </View>
      ) : !cart || cart.items.length === 0 ? (
        <View style={styles.stateWrap}>
          <MaterialCommunityIcons
            name="basket-outline"
            size={36}
            color={colors.primary}
          />
          <Text style={[styles.stateTitle, { color: colors.foreground }]}>
            {text.empty}
          </Text>
          <Text
            style={[
              styles.stateText,
              { color: colors.mutedForeground, textAlign: 'center' },
            ]}
          >
            {text.reviewInCart}
          </Text>
        </View>
      ) : (
        <>
          <ScrollView
            contentContainerStyle={[
              styles.content,
              { paddingBottom: bottomInset + 108 },
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {hasIllustrativeData ? (
              <View
                style={[
                  styles.notice,
                  { backgroundColor: colors.secondary, flexDirection: direction },
                ]}
                accessibilityRole="summary"
              >
                <MaterialCommunityIcons
                  name="information-outline"
                  size={18}
                  color={colors.primary}
                />
                <Text
                  style={[
                    styles.noticeText,
                    { color: colors.foreground, writingDirection: textDirection },
                  ]}
                >
                  {text.notice}
                </Text>
              </View>
            ) : null}

            {!authenticated ? (
              <View
                style={[styles.signInBox, { backgroundColor: colors.secondary }]}
              >
                <Text
                  style={[
                    styles.sectionTitle,
                    { color: colors.foreground, writingDirection: textDirection },
                  ]}
                >
                  {text.signIn}
                </Text>
                <Text
                  style={[
                    styles.helperText,
                    { color: colors.mutedForeground, writingDirection: textDirection },
                  ]}
                >
                  {text.signInNote}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={onSignIn}
                  style={[styles.secondaryButton, { backgroundColor: colors.foreground }]}
                  testID="checkout-sign-in"
                >
                  <Text style={[styles.secondaryButtonText, { color: colors.card }]}>
                    {text.signIn}
                  </Text>
                </Pressable>
              </View>
            ) : null}

            <View
              style={[
                styles.sectionCard,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <View style={[styles.sectionHeader, { flexDirection: direction }]}>
                <Text
                  style={[
                    styles.sectionTitle,
                    { color: colors.foreground, writingDirection: textDirection },
                  ]}
                >
                  {text.address}
                </Text>
                {activeAddress ? (
                  <View style={[styles.addressHeaderActions, { flexDirection: direction }]}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => onEditAddress(activeAddress)}
                      style={styles.textAction}
                      testID="checkout-edit-address"
                    >
                      <Text style={[styles.textActionLabel, { color: colors.mutedForeground }]}>
                        {text.editAddress}
                      </Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      onPress={onChangeAddress}
                      style={styles.textAction}
                      testID="checkout-change-address"
                    >
                      <Text style={[styles.textActionLabel, { color: colors.link }]}>
                        {text.changeAddress}
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
              {activeAddress ? (
                <View
                  style={[
                    styles.addressReviewRow,
                    { flexDirection: direction, backgroundColor: colors.background },
                  ]}
                >
                  <View style={[styles.methodIcon, { backgroundColor: colors.secondary }]}>
                    <MaterialCommunityIcons
                      name="map-marker-outline"
                      size={19}
                      color={colors.primary}
                    />
                  </View>
                  <View style={styles.addressCopy}>
                    <Text
                      style={[
                        styles.addressName,
                        { color: colors.foreground, writingDirection: textDirection },
                      ]}
                    >
                      {activeAddress.recipientName}
                    </Text>
                    <Text
                      style={[
                        styles.addressMeta,
                        { color: colors.mutedForeground, writingDirection: textDirection },
                      ]}
                    >
                      {isArabic ? activeAddress.cityAr : activeAddress.cityEn} —{' '}
                      {activeAddress.area}، {activeAddress.street}
                    </Text>
                    {activeAddress.buildingApartment ||
                    activeAddress.details ||
                    activeAddress.instructions ? (
                      <Text
                        style={[
                          styles.addressMeta,
                          { color: colors.mutedForeground, writingDirection: textDirection },
                        ]}
                      >
                        {[
                          activeAddress.buildingApartment,
                          activeAddress.details,
                          activeAddress.instructions,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                    ) : null}
                    <Text
                      style={[
                        styles.addressMeta,
                        { color: colors.mutedForeground, writingDirection: textDirection },
                      ]}
                    >
                      {activeAddress.phone}
                    </Text>
                  </View>
                </View>
              ) : (
                <View style={styles.missingSelection}>
                  <Text
                    style={[
                      styles.helperText,
                      { color: colors.mutedForeground, writingDirection: textDirection },
                    ]}
                  >
                    {addresses.length > 0 ? text.chooseAddress : text.noAddress}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={addresses.length > 0 ? onChangeAddress : onAddAddress}
                    style={[styles.inlineButton, { borderColor: colors.border }]}
                    testID="checkout-add-or-choose-address"
                  >
                    <Text style={[styles.textActionLabel, { color: colors.link }]}>
                      {addresses.length > 0 ? text.chooseAddress : text.addAddress}
                    </Text>
                  </Pressable>
                </View>
              )}
            </View>

            <View style={[styles.methodCards, { flexDirection: direction }]}>
              <Pressable
                accessibilityRole="button"
                onPress={onEditDelivery}
                style={[
                  styles.methodCard,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
                testID="checkout-edit-delivery"
              >
                <View style={[styles.methodCardHeader, { flexDirection: direction }]}>
                  <MaterialCommunityIcons
                    name="truck-outline"
                    size={18}
                    color={colors.primary}
                  />
                  <Text
                    style={[
                      styles.methodCardLabel,
                      { color: colors.mutedForeground, writingDirection: textDirection },
                    ]}
                  >
                    {text.delivery}
                  </Text>
                  <MaterialCommunityIcons
                    name="pencil-outline"
                    size={15}
                    color={colors.mutedForeground}
                  />
                </View>
                <Text
                  numberOfLines={2}
                  style={[
                    styles.methodCardValue,
                    { color: colors.foreground, writingDirection: textDirection },
                  ]}
                >
                  {activeDelivery
                    ? isArabic
                      ? activeDelivery.nameAr
                      : activeDelivery.nameEn
                    : text.unavailable}
                </Text>
                {activeDelivery?.kind === 'pickup' && selectedPickupLocationId ? (
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.methodCardMeta,
                      { color: colors.mutedForeground, writingDirection: textDirection },
                    ]}
                  >
                    {(() => {
                      const location = activeDelivery.pickupLocations.find(
                        (candidate) => candidate.id === selectedPickupLocationId,
                      );
                      return location
                        ? isArabic
                          ? location.nameAr
                          : location.nameEn
                        : '';
                    })()}
                  </Text>
                ) : null}
                <Text
                  style={[
                    styles.methodCardMeta,
                    { color: colors.mutedForeground, writingDirection: textDirection },
                  ]}
                >
                  {activeDelivery?.feeSyp
                    ? formatSypAmount(activeDelivery.feeSyp, locale)
                    : text.pending}
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={onEditPayment}
                style={[
                  styles.methodCard,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
                testID="checkout-edit-payment"
              >
                <View style={[styles.methodCardHeader, { flexDirection: direction }]}>
                  <MaterialCommunityIcons
                    name="cash-multiple"
                    size={18}
                    color={colors.primary}
                  />
                  <Text
                    style={[
                      styles.methodCardLabel,
                      { color: colors.mutedForeground, writingDirection: textDirection },
                    ]}
                  >
                    {text.payment}
                  </Text>
                  <MaterialCommunityIcons
                    name="pencil-outline"
                    size={15}
                    color={colors.mutedForeground}
                  />
                </View>
                <Text
                  numberOfLines={2}
                  style={[
                    styles.methodCardValue,
                    { color: colors.foreground, writingDirection: textDirection },
                  ]}
                >
                  {activePayment
                    ? isArabic
                      ? activePayment.nameAr
                      : activePayment.nameEn
                    : text.unavailable}
                </Text>
                {activePayment?.descriptionAr || activePayment?.descriptionEn ? (
                  <Text
                    numberOfLines={2}
                    style={[
                      styles.methodCardMeta,
                      { color: colors.mutedForeground, writingDirection: textDirection },
                    ]}
                  >
                    {isArabic
                      ? activePayment.descriptionAr
                      : activePayment.descriptionEn}
                  </Text>
                ) : null}
              </Pressable>
            </View>

            <View
              style={[
                styles.sectionCard,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Text
                style={[
                  styles.sectionTitle,
                  { color: colors.foreground, writingDirection: textDirection },
                ]}
              >
                {text.products}
              </Text>
              {cart.items.map((item, index) => {
                const productName = isArabic ? item.nameAr : item.nameEn;
                const imageSource = resolveCatalogImage(item.imageRef);
                const imageFailed = failedImages[item.productId] ?? false;
                const priceVerified =
                  isCurrencyVerified &&
                  !item.issueCodes.includes('PRICE_UNVERIFIED');
                const lineTotal =
                  priceVerified && item.lineTotalSyp !== null
                    ? formatSypAmount(item.lineTotalSyp, locale)
                    : text.priceUnavailable;
                const unitPrice =
                  priceVerified && item.unitPriceSyp !== null
                    ? formatSypAmount(item.unitPriceSyp, locale)
                    : text.priceUnavailable;
                return (
                  <View
                    key={item.productId}
                    style={[
                      styles.productRow,
                      {
                        flexDirection: direction,
                        borderBottomColor: colors.border,
                        borderBottomWidth: index === cart.items.length - 1 ? 0 : StyleSheet.hairlineWidth,
                      },
                    ]}
                    testID={`checkout-item-${item.productId}`}
                  >
                    <View style={styles.productText}>
                      <Text
                        numberOfLines={2}
                        style={[
                          styles.productName,
                          {
                            color: colors.foreground,
                            textAlign: isArabic ? 'right' : 'left',
                            writingDirection: textDirection,
                          },
                        ]}
                      >
                        {productName}
                      </Text>
                      <Text
                        style={[
                          styles.productMeta,
                          {
                            color: colors.mutedForeground,
                            textAlign: isArabic ? 'right' : 'left',
                            writingDirection: textDirection,
                          },
                        ]}
                      >
                        {item.weight !== null && item.weight > 0
                          ? `${item.weight} ${isArabic ? (item.weightUnit === 'kg' ? 'كجم' : 'جم') : item.weightUnit}`
                          : ''}{' '}
                        ·{' '}
                        {text.quantity}: {item.quantity}
                        {item.isSample ? ` · ${text.sample}` : ''}
                      </Text>
                    </View>
                    <View style={styles.productPricing}>
                      <Text
                        style={[
                          styles.productPrice,
                          { color: colors.foreground, writingDirection: textDirection },
                        ]}
                      >
                        {lineTotal}
                      </Text>
                      <Text
                        style={[
                          styles.productPriceMeta,
                          { color: colors.mutedForeground, writingDirection: textDirection },
                        ]}
                      >
                        {text.unitPrice}: {unitPrice}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.productImageFrame,
                        { backgroundColor: colors.secondary },
                      ]}
                    >
                      {imageSource && !imageFailed ? (
                        <Image
                          source={imageSource}
                          onError={() =>
                            setFailedImages((current) => ({
                              ...current,
                              [item.productId]: true,
                            }))
                          }
                          resizeMode="cover"
                          style={styles.productImage}
                          accessibilityLabel={productName}
                        />
                      ) : (
                        <MaterialCommunityIcons
                          name="hexagon-outline"
                          size={21}
                          color={colors.mutedForeground}
                        />
                      )}
                    </View>
                  </View>
                );
              })}
            </View>

            <View
              style={[
                styles.sectionCard,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Text
                style={[
                  styles.sectionTitle,
                  { color: colors.foreground, writingDirection: textDirection },
                ]}
              >
                {text.invoice}
              </Text>
              <View style={[styles.invoiceRow, { flexDirection: direction }]}>
                <Text style={[styles.invoiceLabel, { color: colors.mutedForeground }]}>
                  {text.subtotal}
                </Text>
                <Text
                  style={[
                    styles.invoiceValue,
                    { color: colors.foreground, writingDirection: textDirection },
                  ]}
                >
                  {amountOrPending(cart.subtotalSyp)}
                </Text>
              </View>
              {activeDelivery?.kind !== 'pickup' && summary?.deliveryDistanceKm != null ? (
                <View style={[styles.invoiceRow, { flexDirection: direction }]}>
                  <Text
                    style={[
                      styles.invoiceLabel,
                      { color: colors.mutedForeground, writingDirection: textDirection },
                    ]}
                  >
                    {text.directDistance}
                  </Text>
                  <Text
                    style={[
                      styles.invoiceValue,
                      { color: colors.foreground, writingDirection: 'ltr' },
                    ]}
                  >
                    {summary.deliveryDistanceKm.toFixed(3)} km
                  </Text>
                </View>
              ) : null}
              <View style={[styles.invoiceRow, { flexDirection: direction }]}>
                <Text style={[styles.invoiceLabel, { color: colors.mutedForeground }]}>
                  {text.deliveryFee}
                </Text>
                <Text
                  style={[
                    styles.invoiceValue,
                    { color: colors.foreground, writingDirection: textDirection },
                  ]}
                >
                  {activeDelivery?.feeSyp
                    ? formatSypAmount(activeDelivery.feeSyp, locale)
                    : text.pending}
                </Text>
              </View>
              {hasApplicableDiscount ? (
                <View style={[styles.invoiceRow, { flexDirection: direction }]}>
                  <Text
                    style={[
                      styles.invoiceLabel,
                      { color: colors.mutedForeground, writingDirection: textDirection },
                    ]}
                  >
                    {cart?.hiveReward
                      ? isArabic
                        ? `👑 مكافأة خليتي ${cart.hiveReward.percent}%`
                        : `👑 My hive reward ${cart.hiveReward.percent}%`
                      : text.discount}
                  </Text>
                  <Text
                    style={[
                      styles.invoiceValue,
                      { color: colors.foreground, writingDirection: textDirection },
                    ]}
                  >
                    {`−${amountOrPending(discountValue)}`}
                  </Text>
                </View>
              ) : null}
              <View
                style={[
                  styles.invoiceTotal,
                  { borderTopColor: colors.border, flexDirection: direction },
                ]}
              >
                <Text
                  style={[
                    styles.totalLabel,
                    { color: colors.foreground, writingDirection: textDirection },
                  ]}
                >
                  {text.total}
                </Text>
                <Text
                  style={[
                    styles.totalValue,
                    { color: colors.foreground, writingDirection: textDirection },
                  ]}
                >
                  {estimatedTotalSyp !== null
                    ? formatSypAmount(estimatedTotalSyp, locale)
                    : text.pending}
                </Text>
              </View>
            </View>

            {blockers.length > 0 ? (
              <View style={[styles.blockersCard, { backgroundColor: colors.secondary }]}>
                <View style={[styles.blockerHeading, { flexDirection: direction }]}>
                  <MaterialCommunityIcons
                    name="information-outline"
                    size={18}
                    color={colors.primary}
                  />
                  <Text
                    style={[
                      styles.blockerTitle,
                      { color: colors.foreground, writingDirection: textDirection },
                    ]}
                  >
                    {text.blockersTitle}
                  </Text>
                </View>
                {[...new Set(blockers)].map((code) => (
                  <Text
                    key={code}
                    style={[
                      styles.blockerLine,
                      { color: colors.mutedForeground, writingDirection: textDirection },
                    ]}
                  >
                    • {blockerCopy(code as keyof typeof text)}
                  </Text>
                ))}
              </View>
            ) : null}

            {blockers.includes('PRICE_CHANGED') ? (
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: acceptPriceChanges }}
                onPress={() => onAcceptPriceChanges(!acceptPriceChanges)}
                style={[styles.consentRow, { flexDirection: direction }]}
                testID="checkout-accept-price-change"
              >
                <MaterialCommunityIcons
                  name={acceptPriceChanges ? 'checkbox-marked' : 'checkbox-blank-outline'}
                  size={20}
                  color={colors.primary}
                />
                <Text
                  style={[
                    styles.consentText,
                    { color: colors.foreground, writingDirection: textDirection },
                  ]}
                >
                  {text.acceptPrice}
                </Text>
              </Pressable>
            ) : null}

            {submitError ? (
              <View style={[styles.errorCard, { backgroundColor: colors.secondary }]}>
                <MaterialCommunityIcons
                  name="alert-circle-outline"
                  size={18}
                  color={colors.primary}
                />
                <Text
                  style={[
                    styles.blockerLine,
                    { color: colors.foreground, writingDirection: textDirection },
                  ]}
                >
                  {submitError || text.orderError}
                </Text>
              </View>
            ) : null}
          </ScrollView>

          <View
            style={[
              styles.footer,
              {
                borderTopColor: colors.border,
                backgroundColor: colors.card,
                paddingBottom: bottomInset,
              },
            ]}
          >
            {!authenticated ? (
              <Pressable
                accessibilityRole="button"
                onPress={onSignIn}
                style={[styles.confirmButton, { backgroundColor: colors.foreground }]}
                testID="checkout-sign-in-footer"
              >
                <Text style={[styles.confirmText, { color: colors.card }]}>
                  {text.signIn}
                </Text>
              </Pressable>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: !canSubmit }}
                disabled={!canSubmit}
                onPress={onConfirm}
                style={[
                  styles.confirmButton,
                  {
                    backgroundColor: colors.foreground,
                    opacity: canSubmit ? 1 : 0.5,
                  },
                ]}
                testID="checkout-confirm"
              >
                {isSubmitting ? (
                  <ActivityIndicator color={colors.card} size="small" />
                ) : (
                  <>
                    <MaterialCommunityIcons
                      name="check-circle-outline"
                      size={20}
                      color={colors.card}
                    />
                    <Text style={[styles.confirmText, { color: colors.card }]}>
                      {canSubmit ? text.confirm : text.blocked}
                    </Text>
                  </>
                )}
              </Pressable>
            )}
            {!canSubmit && authenticated && !isSubmitting ? (
              <Text
                style={[
                  styles.footerHint,
                  { color: colors.mutedForeground, writingDirection: textDirection },
                ]}
              >
                {text.blocked}
              </Text>
            ) : null}
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, minHeight: '100%' },
  header: {
    minHeight: 57,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 15,
    paddingBottom: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerButton: {
    width: 38,
    height: 38,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSpacer: { width: 38, height: 38 },
  headerTitle: { flex: 1, textAlign: 'center', fontFamily: 'ElMessiri_700Bold', fontSize: 17 },
  content: { paddingHorizontal: 18, paddingTop: 15, gap: 12 },
  notice: {
    minHeight: 48,
    alignItems: 'center',
    gap: 9,
    borderRadius: 16,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  noticeText: { flex: 1, fontFamily: 'Cairo_400Regular', fontSize: 10, lineHeight: 15 },
  sectionCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 21,
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 10,
  },
  sectionHeader: { alignItems: 'center', justifyContent: 'space-between', minHeight: 26 },
  addressHeaderActions: { alignItems: 'center', gap: 12 },
  sectionTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 14, lineHeight: 20 },
  textAction: { minHeight: 28, justifyContent: 'center' },
  textActionLabel: { fontFamily: 'Cairo_500Medium', fontSize: 10 },
  addressReviewRow: {
    minHeight: 76,
    borderRadius: 15,
    padding: 10,
    alignItems: 'center',
    gap: 10,
  },
  addressCopy: { flex: 1, minWidth: 0, gap: 3 },
  addressName: { fontFamily: 'Cairo_600SemiBold', fontSize: 12, lineHeight: 17 },
  addressMeta: { fontFamily: 'Cairo_400Regular', fontSize: 9, lineHeight: 13 },
  methodIcon: {
    width: 36,
    height: 36,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  missingSelection: { alignItems: 'flex-start', gap: 8 },
  inlineButton: {
    minHeight: 34,
    paddingHorizontal: 11,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 11,
    justifyContent: 'center',
  },
  methodCards: { gap: 9 },
  methodCard: {
    flex: 1,
    minWidth: 0,
    minHeight: 91,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 19,
    paddingHorizontal: 10,
    paddingVertical: 11,
    gap: 5,
  },
  methodCardHeader: { alignItems: 'center', gap: 5 },
  methodCardLabel: { flex: 1, fontFamily: 'Cairo_400Regular', fontSize: 9 },
  methodCardValue: { fontFamily: 'Cairo_600SemiBold', fontSize: 11, lineHeight: 16 },
  methodCardMeta: { fontFamily: 'Cairo_400Regular', fontSize: 9, lineHeight: 13 },
  productRow: {
    minHeight: 74,
    alignItems: 'center',
    gap: 9,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  productText: { flex: 1, minWidth: 0, gap: 4 },
  productName: { fontFamily: 'Cairo_600SemiBold', fontSize: 11, lineHeight: 16 },
  productMeta: { fontFamily: 'Cairo_400Regular', fontSize: 9, lineHeight: 13 },
  productPricing: { minWidth: 92, alignItems: 'flex-start', gap: 3 },
  productPrice: { fontFamily: 'Cairo_600SemiBold', fontSize: 10, textAlign: 'left' },
  productPriceMeta: { fontFamily: 'Cairo_400Regular', fontSize: 8, textAlign: 'left' },
  productImageFrame: {
    width: 46,
    height: 46,
    borderRadius: 14,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  productImage: { width: '100%', height: '100%' },
  invoiceRow: {
    minHeight: 28,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  invoiceLabel: { fontFamily: 'Cairo_400Regular', fontSize: 10 },
  invoiceValue: { fontFamily: 'Cairo_500Medium', fontSize: 10 },
  invoiceTotal: {
    minHeight: 43,
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: 3,
    paddingTop: 10,
    gap: 10,
  },
  totalLabel: { fontFamily: 'Cairo_700Bold', fontSize: 13 },
  totalValue: { fontFamily: 'Cairo_700Bold', fontSize: 14 },
  blockersCard: { borderRadius: 16, padding: 12, gap: 7 },
  blockerHeading: { alignItems: 'center', gap: 7 },
  blockerTitle: { fontFamily: 'Cairo_600SemiBold', fontSize: 12 },
  blockerLine: { fontFamily: 'Cairo_400Regular', fontSize: 10, lineHeight: 15 },
  consentRow: { minHeight: 44, alignItems: 'center', gap: 8 },
  consentText: { flex: 1, fontFamily: 'Cairo_400Regular', fontSize: 11, lineHeight: 17 },
  errorCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 11, borderRadius: 12 },
  signInBox: { borderRadius: 16, padding: 12, gap: 10 },
  helperText: { fontFamily: 'Cairo_400Regular', fontSize: 10, lineHeight: 15 },
  secondaryButton: { minHeight: 41, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  secondaryButtonText: { fontFamily: 'Cairo_600SemiBold', fontSize: 12 },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 18, paddingTop: 10, gap: 5 },
  confirmButton: {
    minHeight: 48,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  confirmText: { fontFamily: 'Cairo_700Bold', fontSize: 13 },
  footerHint: { textAlign: 'center', fontFamily: 'Cairo_400Regular', fontSize: 9, lineHeight: 13 },
  stateWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 11, paddingHorizontal: 26 },
  stateTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 16, textAlign: 'center' },
  stateText: { fontFamily: 'Cairo_400Regular', fontSize: 11, lineHeight: 17 },
  retryButton: { minWidth: 130, minHeight: 42, paddingHorizontal: 15, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  retryText: { fontFamily: 'Cairo_600SemiBold', fontSize: 12 },
});
