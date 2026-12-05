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
  OrderDetails,
} from '@workspace/api-client-react';
import {
  formatSypAmount,
  parseSypMinorUnits,
  sypMinorUnitsToAmount,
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
  deliveryMethodLocked: boolean;
  paymentMethodLocked: boolean;
  selectedPaymentCode: string | null;
  acceptPriceChanges: boolean;
  order: OrderDetails | null;
  isSubmitting: boolean;
  isCancelling: boolean;
  submitError: string | null;
  onBack: () => void;
  onRetry: () => void;
  onSignIn: () => void;
  onSelectAddress: (id: string) => void;
  onAddAddress: () => void;
  onManageAddresses: () => void;
  onEditAddress: (address: DeliveryAddress) => void;
  onDeleteAddress: (address: DeliveryAddress) => void;
  onSelectDelivery: (code: string) => void;
  onSelectPickupLocation: (id: string) => void;
  onSelectPayment: (code: string) => void;
  onAcceptPriceChanges: (accepted: boolean) => void;
  onConfirm: () => void;
  onCancelOrder: () => void;
};

const copy = {
  ar: {
    title: 'مراجعة وإتمام الطلب',
    products: 'المنتجات المختارة',
    editCart: 'تعديل السلة',
    address: 'عنوان التوصيل',
    addAddress: 'إضافة عنوان',
    manageAddresses: 'إدارة العناوين',
    editAddress: 'تعديل',
    deleteAddress: 'حذف العنوان',
    chooseAddress: 'اختر عنوانًا للتوصيل',
    hideAddresses: 'إخفاء العناوين',
    noAddress: 'لا يوجد عنوان محفوظ.',
    delivery: 'طريقة التوصيل',
    deliveryPending: 'لم يتم إعداد طرق التوصيل بعد.',
    deliveryLocked: 'للتحرير، ارجع إلى الخطوة السابقة.',
    unavailableReasons: {
      ADDRESS_REQUIRED: 'اختر عنوان التوصيل أولاً.',
      SERVICE_NOT_VERIFIED: 'الخدمة بانتظار التحقق من إعداداتها.',
      COLD_CHAIN_NOT_VERIFIED: 'لم يتم التحقق من توفر النقل المبرد.',
      FEE_NOT_CONFIGURED: 'رسوم التوصيل تحدد لاحقاً.',
      CITY_NOT_COVERED: 'هذه الطريقة لا تغطي مدينة العنوان.',
      INTERCITY_ROUTE_NOT_CONFIGURED: 'المسار بين المحافظات غير مهيأ.',
      PICKUP_LOCATION_NOT_CONFIGURED: 'لا توجد نقطة استلام مؤهلة لهذا العنوان.',
      METHOD_TYPE_NOT_CONFIGURED: 'نوع طريقة التوصيل غير مهيأ.',
    },
    pickup: 'نقطة الاستلام',
    payment: 'طريقة الدفع',
    paymentPending: 'خيارات الدفع غير مهيأة بعد.',
    paymentLocked: 'للتحرير، ارجع إلى الخطوة السابقة.',
    invoice: 'ملخص الفاتورة',
    subtotal: 'المجموع الفرعي',
    deliveryFee: 'تكلفة التوصيل',
    discount: 'الخصم',
    total: 'الإجمالي النهائي',
    pending: 'يُحدد بعد الإعداد',
    signIn: 'سجّل الدخول للمتابعة',
    signInNote: 'يلزم تسجيل الدخول قبل حفظ العنوان أو إرسال الطلب.',
    confirm: 'تأكيد الطلب',
    confirming: 'جارٍ تأكيد الطلب',
    blocked: 'لا يمكن تأكيد الطلب الآن',
    loading: 'جارٍ تحميل تفاصيل الطلب',
    retry: 'إعادة المحاولة',
    loadError: 'تعذر تحميل بيانات إتمام الطلب.',
    sample: 'عينة بيانات',
    priceUnavailable: 'السعر غير متاح',
    unit: 'الكمية',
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
    pendingTitle: 'تم تسجيل الطلب بانتظار التأكيد',
    cancelledTitle: 'تم إلغاء الطلب',
    orderRef: 'رقم الطلب',
    noFakePayment: 'لم يتم تحصيل أي مبلغ إلكتروني.',
    cancelOrder: 'إلغاء الطلب',
    orderError: 'تعذر إنشاء الطلب. راجع البيانات وحاول مرة أخرى.',
    deleteConfirm: 'تأكيد حذف عنوان التوصيل؟',
    empty: 'السلة فارغة',
    reviewInCart: 'أضف المنتجات من صفحة السلة للمتابعة.',
  },
  en: {
    title: 'Review and checkout',
    products: 'Selected products',
    editCart: 'Edit cart',
    address: 'Delivery address',
    addAddress: 'Add address',
    manageAddresses: 'Manage addresses',
    editAddress: 'Edit',
    deleteAddress: 'Delete address',
    chooseAddress: 'Choose a delivery address',
    hideAddresses: 'Hide addresses',
    noAddress: 'No saved address.',
    delivery: 'Delivery method',
    deliveryPending: 'Delivery methods have not been configured.',
    deliveryLocked: 'Go back to the previous step to change this method.',
    unavailableReasons: {
      ADDRESS_REQUIRED: 'Choose a delivery address first.',
      SERVICE_NOT_VERIFIED: 'This service has not been operationally verified.',
      COLD_CHAIN_NOT_VERIFIED: 'Refrigerated transport has not been verified.',
      FEE_NOT_CONFIGURED: 'Delivery fees are not configured yet.',
      CITY_NOT_COVERED: 'This method does not cover the address city.',
      INTERCITY_ROUTE_NOT_CONFIGURED: 'The intercity route is not configured.',
      PICKUP_LOCATION_NOT_CONFIGURED: 'No pickup point is available for this address.',
      METHOD_TYPE_NOT_CONFIGURED: 'This delivery method is not fully configured.',
    },
    pickup: 'Pickup point',
    payment: 'Payment method',
    paymentPending: 'Payment options have not been configured.',
    paymentLocked: 'Go back to the previous step to change the method.',
    invoice: 'Invoice summary',
    subtotal: 'Subtotal',
    deliveryFee: 'Delivery fee',
    discount: 'Discount',
    total: 'Final total',
    pending: 'Pending setup',
    signIn: 'Sign in to continue',
    signInNote: 'Sign in is required before saving an address or submitting an order.',
    confirm: 'Confirm order',
    confirming: 'Confirming order',
    blocked: 'Order confirmation is unavailable',
    loading: 'Loading checkout details',
    retry: 'Try again',
    loadError: 'Checkout details could not be loaded.',
    sample: 'Sample data',
    priceUnavailable: 'Price unavailable',
    unit: 'Qty',
    blockersTitle: 'Requirements not met',
    EMPTY_CART: 'Add products to your cart first.',
    ACCOUNT_INACTIVE: 'This account is not allowed to place an order yet.',
    NO_ADDRESS: 'Add a saved delivery address.',
    NO_DELIVERY_METHOD: 'Delivery methods have not been configured.',
    NO_PAYMENT_METHOD: 'Payment options have not been configured.',
    SAMPLE_PRODUCT: 'The cart contains a sample product that cannot be ordered.',
    PRICE_UNVERIFIED: 'A product price currency is unverified.',
    PRICE_UNAVAILABLE: 'A product price is unavailable.',
    PRICE_CHANGED: 'A product price changed. Review the current price before continuing.',
    STOCK_UNKNOWN: 'Stock for a product is unconfirmed.',
    OUT_OF_STOCK: 'A product is unavailable.',
    INSUFFICIENT_STOCK: 'A product quantity exceeds available stock.',
    PRODUCT_UNAVAILABLE: 'A product is no longer available.',
    acceptPrice: 'I agree to continue with the current displayed prices.',
    pendingTitle: 'Order submitted and awaiting confirmation',
    cancelledTitle: 'Order cancelled',
    orderRef: 'Order number',
    noFakePayment: 'No online payment was collected.',
    cancelOrder: 'Cancel order',
    orderError: 'The order could not be created. Review the details and try again.',
    deleteConfirm: 'Confirm delivery address deletion?',
    empty: 'Your cart is empty',
    reviewInCart: 'Add products from the cart page to continue.',
  },
} as const;

function formatAmount(value: string | null | undefined, locale: 'ar' | 'en') {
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
  deliveryMethodLocked,
  paymentMethodLocked,
  selectedPaymentCode,
  acceptPriceChanges,
  order,
  isSubmitting,
  isCancelling,
  submitError,
  onBack,
  onRetry,
  onSignIn,
  onSelectAddress,
  onAddAddress,
  onManageAddresses,
  onEditAddress,
  onDeleteAddress,
  onSelectDelivery,
  onSelectPickupLocation,
  onSelectPayment,
  onAcceptPriceChanges,
  onConfirm,
  onCancelOrder,
}: Props) {
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const isArabic = locale === 'ar';
  const direction = isArabic ? 'row-reverse' : 'row';
  const textDirection = isArabic ? 'rtl' : 'ltr';
  const text = copy[locale];
  const [showAllAddresses, setShowAllAddresses] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const cart = authenticated ? summary?.cart ?? null : guestCart;
  const addresses = summary?.addresses ?? [];
  const deliveryMethods = summary?.deliveryMethods ?? [];
  const paymentMethods = summary?.paymentMethods ?? [];
  const activeAddress = addresses.find((address) => address.id === selectedAddressId) ?? null;
  const preferredAddress = activeAddress ?? addresses.find((address) => address.isDefault) ?? addresses[0] ?? null;
  const displayedAddresses = showAllAddresses
    ? addresses
    : preferredAddress
      ? [preferredAddress]
      : [];
  const activeDelivery =
    deliveryMethods.find(
      (method) => method.code === selectedDeliveryCode && method.isAvailable,
    ) ?? null;
  const activePayment = paymentMethods.find((method) => method.code === selectedPaymentCode) ?? null;
  const blockers = summary?.blockers ?? [];
  const nonPriceBlockers = blockers.filter((code) => code !== 'PRICE_CHANGED');
  const priceChangeNeedsConsent = blockers.includes('PRICE_CHANGED') && !acceptPriceChanges;
  const isCurrencyVerified = cart?.currencyCode === 'SYP';
  const validSubtotal = isCurrencyVerified ? cart?.subtotalSyp ?? null : null;
  const totalSyp = useMemo(() => {
    if (!validSubtotal || !activeDelivery) return null;
    const subtotalMinor = parseSypMinorUnits(validSubtotal);
    if (!activeDelivery.feeSyp) return null;
    const feeMinor = parseSypMinorUnits(activeDelivery.feeSyp);
    if (subtotalMinor === null || feeMinor === null) return null;
    return sypMinorUnitsToAmount(subtotalMinor + feeMinor);
  }, [activeDelivery, validSubtotal]);
  const canSubmit =
    authenticated &&
    Boolean(summary) &&
    nonPriceBlockers.length === 0 &&
    !priceChangeNeedsConsent &&
    Boolean(activeAddress && activeDelivery && activePayment) &&
    (activeDelivery?.kind !== 'pickup' ||
      Boolean(
        activeDelivery.pickupLocations.some(
          (location) => location.id === selectedPickupLocationId,
        ),
      )) &&
    !isSubmitting &&
    !order;
  const canShowTotal =
    nonPriceBlockers.length === 0 &&
    !priceChangeNeedsConsent &&
    totalSyp !== null;
  const bottomInset =
    Platform.OS === 'web' ? Math.max(insets.bottom, 15) : Math.max(insets.bottom, 8);

  const blockerCopy = (code: keyof typeof text) => text[code] as string;
  const amountOrPending = (value: string | null) =>
    isCurrencyVerified && value !== null ? formatAmount(value, locale) : text.pending;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          {
            borderBottomColor: colors.border,
            paddingTop: Platform.OS === 'web' ? 8 : Math.max(insets.top, 8),
            flexDirection: direction,
          },
        ]}
      >
        <Pressable
          accessibilityLabel={isArabic ? 'رجوع' : 'Back'}
          accessibilityRole="button"
          onPress={onBack}
          style={[styles.headerButton, { borderColor: colors.border, backgroundColor: colors.card }]}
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
          <Text style={[styles.stateText, { color: colors.mutedForeground }]}>{text.loading}</Text>
        </View>
      ) : error ? (
        <View style={styles.stateWrap}>
          <MaterialCommunityIcons name="cloud-alert-outline" size={34} color={colors.primary} />
          <Text style={[styles.stateTitle, { color: colors.foreground }]}>{text.loadError}</Text>
          <Text style={[styles.stateText, { color: colors.mutedForeground }]}>{error}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={onRetry}
            style={[styles.retryButton, { backgroundColor: colors.foreground }]}
            testID="checkout-retry"
          >
            <Text style={[styles.retryText, { color: colors.card }]}>{text.retry}</Text>
          </Pressable>
        </View>
      ) : order ? (
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: bottomInset + 30 }]}
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.orderSuccess, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.orderIcon, { backgroundColor: colors.secondary }]}>
              <MaterialCommunityIcons name="clipboard-check-outline" size={26} color={colors.primary} />
            </View>
            <Text style={[styles.sectionTitle, { color: colors.foreground, textAlign: 'center' }]}>
              {order.status === 'cancelled' ? text.cancelledTitle : text.pendingTitle}
            </Text>
            <Text style={[styles.orderReference, { color: colors.mutedForeground, writingDirection: textDirection }]}>
              {text.orderRef}: {order.reference}
            </Text>
            <Text style={[styles.orderNote, { color: colors.mutedForeground, writingDirection: textDirection }]}>
              {text.noFakePayment}
            </Text>
            <Text style={[styles.totalValue, { color: colors.foreground, marginTop: 8 }]}>
              {formatSypAmount(order.totalSyp, locale)}
            </Text>
            {order.status === 'pending_confirmation' && order.paymentStatus === 'unpaid' ? (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: isCancelling }}
                disabled={isCancelling}
                onPress={onCancelOrder}
                style={[
                  styles.cancelOrderButton,
                  { borderColor: colors.border, opacity: isCancelling ? 0.5 : 1 },
                ]}
                testID="checkout-cancel-order"
              >
                {isCancelling ? (
                  <ActivityIndicator color={colors.mutedForeground} size="small" />
                ) : (
                  <Text style={[styles.cancelOrderText, { color: colors.mutedForeground }]}>
                    {text.cancelOrder}
                  </Text>
                )}
              </Pressable>
            ) : null}
          </View>
        </ScrollView>
      ) : !cart || cart.items.length === 0 ? (
        <View style={styles.stateWrap}>
          <MaterialCommunityIcons name="basket-outline" size={36} color={colors.primary} />
          <Text style={[styles.stateTitle, { color: colors.foreground }]}>{text.empty}</Text>
          <Text style={[styles.stateText, { color: colors.mutedForeground, textAlign: 'center' }]}>
            {text.reviewInCart}
          </Text>
        </View>
      ) : (
        <>
          <ScrollView
            contentContainerStyle={[styles.content, { paddingBottom: bottomInset + 116 }]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {!authenticated ? (
              <View style={[styles.signInBox, { backgroundColor: colors.secondary }]}>
                <View style={styles.signInCopy}>
                  <Text style={[styles.sectionTitle, { color: colors.foreground, writingDirection: textDirection }]}>
                    {text.signIn}
                  </Text>
                  <Text style={[styles.helperText, { color: colors.mutedForeground, writingDirection: textDirection }]}>
                    {text.signInNote}
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  onPress={onSignIn}
                  style={[styles.signInButton, { backgroundColor: colors.foreground }]}
                  testID="checkout-sign-in"
                >
                  <Text style={[styles.signInButtonText, { color: colors.card }]}>{text.signIn}</Text>
                </Pressable>
              </View>
            ) : null}

            <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={[styles.sectionHeader, { flexDirection: direction }]}>
                <Text style={[styles.sectionTitle, { color: colors.foreground, writingDirection: textDirection }]}>
                  {text.products}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={onBack}
                  style={styles.textAction}
                  testID="checkout-edit-cart"
                >
                  <Text style={[styles.textActionLabel, { color: colors.mutedForeground }]}>{text.editCart}</Text>
                </Pressable>
              </View>
              {cart.items.map((item) => {
                const productName = isArabic ? item.nameAr : item.nameEn;
                const imageSource = resolveCatalogImage(item.imageRef);
                const imageFailed = failedImages[item.productId] ?? false;
                const linePrice =
                  isCurrencyVerified &&
                  !item.issueCodes.includes('PRICE_UNVERIFIED') &&
                  item.lineTotalSyp !== null
                    ? formatSypAmount(item.lineTotalSyp, locale)
                    : text.priceUnavailable;
                return (
                  <View
                    key={item.productId}
                    style={[styles.productRow, { flexDirection: direction, borderBottomColor: colors.border }]}
                    testID={`checkout-item-${item.productId}`}
                  >
                    <View style={styles.productText}>
                      <Text
                        numberOfLines={2}
                        style={[
                          styles.productName,
                          { color: colors.foreground, textAlign: isArabic ? 'right' : 'left', writingDirection: textDirection },
                        ]}
                      >
                        {productName}
                      </Text>
                      <Text style={[styles.productMeta, { color: colors.mutedForeground, textAlign: isArabic ? 'right' : 'left', writingDirection: textDirection }]}>
                        {item.quantity} × {item.weight > 0 ? `${item.weight} ${item.weightUnit}` : ''}
                        {item.isSample ? ` · ${text.sample}` : ''}
                      </Text>
                    </View>
                    <Text style={[styles.productPrice, { color: colors.foreground, writingDirection: textDirection }]}>
                      {linePrice}
                    </Text>
                    <View style={[styles.productImageFrame, { backgroundColor: colors.secondary }]}>
                      {imageSource && !imageFailed ? (
                        <Image
                          source={imageSource}
                          onError={() => setFailedImages((current) => ({ ...current, [item.productId]: true }))}
                          resizeMode="cover"
                          style={styles.productImage}
                          accessibilityLabel={productName}
                        />
                      ) : (
                        <MaterialCommunityIcons name="hexagon-outline" size={21} color={colors.mutedForeground} />
                      )}
                    </View>
                  </View>
                );
              })}
            </View>

            <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={[styles.sectionHeader, { flexDirection: direction }]}>
                <Text style={[styles.sectionTitle, { color: colors.foreground, writingDirection: textDirection }]}>
                  {text.address}
                </Text>
                {authenticated ? (
                  <View style={[styles.addressHeaderActions, { flexDirection: direction }]}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={onManageAddresses}
                      style={styles.textAction}
                      testID="checkout-manage-addresses"
                    >
                      <Text style={[styles.textActionLabel, { color: colors.primary }]}>
                        {text.manageAddresses}
                      </Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      onPress={onAddAddress}
                      style={styles.textAction}
                      testID="checkout-add-address"
                    >
                      <Text style={[styles.textActionLabel, { color: colors.primary }]}>
                        {text.addAddress}
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
              {addresses.length === 0 ? (
                <Text style={[styles.helperText, { color: colors.mutedForeground, writingDirection: textDirection }]}>
                  {authenticated ? text.noAddress : text.signInNote}
                </Text>
              ) : (
                displayedAddresses.map((address) => {
                  const selected = address.id === selectedAddressId;
                  const addressLabel =
                    address.addressLabel === 'home'
                      ? isArabic ? 'المنزل' : 'Home'
                      : address.addressLabel === 'work'
                        ? isArabic ? 'العمل' : 'Work'
                        : address.addressLabel === 'other'
                          ? isArabic ? 'أخرى' : 'Other'
                          : address.addressLabel;
                  return (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      key={address.id}
                      onPress={() => onSelectAddress(address.id)}
                      style={[
                        styles.addressRow,
                        {
                          borderColor: selected ? colors.primary : colors.border,
                          flexDirection: direction,
                        },
                      ]}
                    >
                      <View style={[styles.addressIcon, { backgroundColor: colors.secondary }]}>
                        <MaterialCommunityIcons name="map-marker-outline" size={19} color={colors.primary} />
                      </View>
                      <View style={styles.addressCopy}>
                        <Text style={[styles.addressName, { color: colors.foreground, writingDirection: textDirection }]}>
                          {addressLabel
                            ? `${addressLabel} — ${isArabic ? address.cityAr : address.cityEn}`
                            : `${isArabic ? address.cityAr : address.cityEn} — ${address.area}`}
                        </Text>
                        <Text style={[styles.addressMeta, { color: colors.mutedForeground, writingDirection: textDirection }]}>
                          {address.recipientName} · {address.phone}
                        </Text>
                        <Text numberOfLines={1} style={[styles.addressMeta, { color: colors.mutedForeground, writingDirection: textDirection }]}>
                          {address.area} · {address.street}
                        </Text>
                        {address.buildingApartment || address.instructions || address.details ? (
                          <Text
                            numberOfLines={1}
                            style={[styles.addressMeta, { color: colors.mutedForeground, writingDirection: textDirection }]}
                          >
                            {[address.buildingApartment, address.instructions, address.details]
                              .filter(Boolean)
                              .join(' · ')}
                          </Text>
                        ) : null}
                      </View>
                      <View style={styles.addressActions}>
                        <Pressable
                          accessibilityLabel={text.editAddress}
                          accessibilityRole="button"
                          hitSlop={8}
                          onPress={() => onEditAddress(address)}
                          style={styles.smallAction}
                          testID={`checkout-edit-address-${address.id}`}
                        >
                          <MaterialCommunityIcons name="pencil-outline" size={17} color={colors.mutedForeground} />
                        </Pressable>
                        <Pressable
                          accessibilityLabel={text.deleteAddress}
                          accessibilityRole="button"
                          hitSlop={8}
                          onPress={() => onDeleteAddress(address)}
                          style={styles.smallAction}
                          testID={`checkout-delete-address-${address.id}`}
                        >
                          <MaterialCommunityIcons name="delete-outline" size={17} color={colors.mutedForeground} />
                        </Pressable>
                      </View>
                    </Pressable>
                  );
                })
              )}
              {addresses.length > 1 ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setShowAllAddresses((current) => !current)}
                  style={styles.textAction}
                  testID="checkout-toggle-addresses"
                >
                  <Text style={[styles.textActionLabel, { color: colors.primary }]}>
                    {showAllAddresses ? text.hideAddresses : text.chooseAddress}
                  </Text>
                </Pressable>
              ) : null}
            </View>

            <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.sectionTitle, { color: colors.foreground, writingDirection: textDirection }]}>
                {text.delivery}
              </Text>
              {deliveryMethodLocked ? (
                <Text style={[styles.pendingText, { color: colors.mutedForeground, writingDirection: textDirection }]}>
                  {text.deliveryLocked}
                </Text>
              ) : null}
              {deliveryMethods.length === 0 ? (
                <Text style={[styles.pendingText, { color: colors.mutedForeground, writingDirection: textDirection }]}>
                  {text.deliveryPending}
                </Text>
              ) : (
                deliveryMethods.map((method) => {
                  const selected =
                    method.code === selectedDeliveryCode && method.isAvailable;
                  const disabled = !method.isAvailable || deliveryMethodLocked;
                  const unavailableReason = method.unavailableReason
                    ? text.unavailableReasons[method.unavailableReason]
                    : null;
                  return (
                    <View key={method.code} style={styles.methodOptionGroup}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ selected, disabled }}
                        disabled={disabled}
                        onPress={() => {
                          if (!disabled) onSelectDelivery(method.code);
                        }}
                        style={[
                          styles.methodRow,
                          {
                            borderColor: selected ? colors.primary : colors.border,
                            flexDirection: direction,
                            opacity: disabled ? 0.58 : 1,
                          },
                        ]}
                      >
                        <View style={[styles.methodIcon, { backgroundColor: colors.secondary }]}>
                          <MaterialCommunityIcons
                            name={
                              method.kind === 'pickup'
                                ? 'storefront-outline'
                                : method.kind === 'intercity_refrigerated'
                                  ? 'snowflake'
                                  : 'truck-outline'
                            }
                            size={18}
                            color={colors.primary}
                          />
                        </View>
                        <View style={styles.methodCopy}>
                          <Text style={[styles.methodTitle, { color: colors.foreground, writingDirection: textDirection }]}>
                            {isArabic ? method.nameAr : method.nameEn}
                          </Text>
                          {method.descriptionAr || method.descriptionEn ? (
                            <Text style={[styles.methodMeta, { color: colors.mutedForeground, writingDirection: textDirection }]}>
                              {isArabic ? method.descriptionAr : method.descriptionEn}
                            </Text>
                          ) : null}
                          {unavailableReason ? (
                            <Text style={[styles.methodMeta, { color: colors.mutedForeground, writingDirection: textDirection }]}>
                              {unavailableReason}
                            </Text>
                          ) : null}
                        </View>
                        <Text style={[styles.methodPrice, { color: colors.foreground, writingDirection: textDirection }]}>
                          {method.feeSyp
                            ? formatSypAmount(method.feeSyp, locale)
                            : text.pending}
                        </Text>
                      </Pressable>
                      {method.kind === 'pickup' && method.isAvailable
                        ? method.pickupLocations.map((location) => {
                            const pickupSelected =
                              selected &&
                              location.id === selectedPickupLocationId;
                            return (
                              <Pressable
                                accessibilityRole="button"
                                accessibilityState={{ selected: pickupSelected, disabled: deliveryMethodLocked }}
                                disabled={deliveryMethodLocked}
                                key={location.id}
                                onPress={() => {
                                  onSelectDelivery(method.code);
                                  onSelectPickupLocation(location.id);
                                }}
                                style={[
                                  styles.pickupOption,
                                  {
                                    borderColor: pickupSelected
                                      ? colors.primary
                                      : colors.border,
                                    backgroundColor: colors.background,
                                    flexDirection: direction,
                                  },
                                ]}
                                testID={`checkout-pickup-location-${location.id}`}
                              >
                                <View style={styles.methodCopy}>
                                  <Text style={[styles.methodMeta, { color: colors.foreground, writingDirection: textDirection }]}>
                                    {isArabic ? location.nameAr : location.nameEn}
                                  </Text>
                                  <Text style={[styles.methodMeta, { color: colors.mutedForeground, writingDirection: textDirection }]}>
                                    {isArabic
                                      ? `${location.addressAr} · ${location.cityAr}`
                                      : `${location.addressEn} · ${location.cityEn}`}
                                  </Text>
                                  {location.operatingHoursAr ||
                                  location.operatingHoursEn ? (
                                    <Text style={[styles.methodMeta, { color: colors.mutedForeground, writingDirection: textDirection }]}>
                                      {isArabic
                                        ? location.operatingHoursAr
                                        : location.operatingHoursEn}
                                    </Text>
                                  ) : null}
                                </View>
                                <MaterialCommunityIcons
                                  name={
                                    pickupSelected
                                      ? 'radiobox-marked'
                                      : 'radiobox-blank'
                                  }
                                  size={17}
                                  color={
                                    pickupSelected
                                      ? colors.primary
                                      : colors.mutedForeground
                                  }
                                />
                              </Pressable>
                            );
                          })
                        : null}
                    </View>
                  );
                })
              )}
            </View>

            <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.sectionTitle, { color: colors.foreground, writingDirection: textDirection }]}>
                {text.payment}
              </Text>
              {paymentMethodLocked ? (
                <Text style={[styles.pendingText, { color: colors.mutedForeground, writingDirection: textDirection }]}>
                  {text.paymentLocked}
                </Text>
              ) : null}
              {paymentMethods.length === 0 ? (
                <Text style={[styles.pendingText, { color: colors.mutedForeground, writingDirection: textDirection }]}>
                  {text.paymentPending}
                </Text>
              ) : (
                paymentMethods.map((method) => {
                  const selected = method.code === selectedPaymentCode;
                  return (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ selected, disabled: paymentMethodLocked }}
                      disabled={paymentMethodLocked}
                      key={method.code}
                      onPress={() => onSelectPayment(method.code)}
                      style={[
                        styles.methodRow,
                        {
                          borderColor: selected ? colors.primary : colors.border,
                          flexDirection: direction,
                          opacity: paymentMethodLocked ? 0.88 : 1,
                        },
                      ]}
                    >
                      <View style={[styles.methodIcon, { backgroundColor: colors.secondary }]}>
                        <MaterialCommunityIcons name="cash-multiple" size={18} color={colors.primary} />
                      </View>
                      <View style={styles.methodCopy}>
                        <Text style={[styles.methodTitle, { color: colors.foreground, writingDirection: textDirection }]}>
                          {isArabic ? method.nameAr : method.nameEn}
                        </Text>
                        {method.descriptionAr || method.descriptionEn ? (
                          <Text style={[styles.methodMeta, { color: colors.mutedForeground, writingDirection: textDirection }]}>
                            {isArabic ? method.descriptionAr : method.descriptionEn}
                          </Text>
                        ) : null}
                      </View>
                      <MaterialCommunityIcons
                        name={selected ? 'radiobox-marked' : 'radiobox-blank'}
                        size={18}
                        color={selected ? colors.primary : colors.mutedForeground}
                      />
                    </Pressable>
                  );
                })
              )}
            </View>

            <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.sectionTitle, { color: colors.foreground, writingDirection: textDirection }]}>
                {text.invoice}
              </Text>
              <View style={[styles.invoiceRow, { flexDirection: direction }]}>
                <Text style={[styles.invoiceLabel, { color: colors.mutedForeground, writingDirection: textDirection }]}>{text.subtotal}</Text>
                <Text style={[styles.invoiceValue, { color: colors.foreground, writingDirection: textDirection }]}>
                  {amountOrPending(validSubtotal)}
                </Text>
              </View>
              <View style={[styles.invoiceRow, { flexDirection: direction }]}>
                <Text style={[styles.invoiceLabel, { color: colors.mutedForeground, writingDirection: textDirection }]}>{text.deliveryFee}</Text>
                <Text style={[styles.invoiceValue, { color: colors.foreground, writingDirection: textDirection }]}>
                  {activeDelivery?.feeSyp
                    ? formatSypAmount(activeDelivery.feeSyp, locale)
                    : text.pending}
                </Text>
              </View>
              <View style={[styles.invoiceRow, { flexDirection: direction }]}>
                <Text style={[styles.invoiceLabel, { color: colors.mutedForeground, writingDirection: textDirection }]}>{text.discount}</Text>
                <Text style={[styles.invoiceValue, { color: colors.foreground, writingDirection: textDirection }]}>
                  {amountOrPending(cart?.discountSyp ?? null)}
                </Text>
              </View>
              <View style={[styles.invoiceTotal, { borderTopColor: colors.border, flexDirection: direction }]}>
                <Text style={[styles.totalLabel, { color: colors.foreground, writingDirection: textDirection }]}>{text.total}</Text>
                <Text style={[styles.totalValue, { color: colors.foreground, writingDirection: textDirection }]}>
                  {canShowTotal && totalSyp ? formatSypAmount(totalSyp, locale) : text.pending}
                </Text>
              </View>
            </View>

            {blockers.length > 0 ? (
              <View style={[styles.blockersCard, { backgroundColor: colors.secondary }]}>
                <View style={[styles.blockerHeading, { flexDirection: direction }]}>
                  <MaterialCommunityIcons name="information-outline" size={18} color={colors.primary} />
                  <Text style={[styles.blockerTitle, { color: colors.foreground, writingDirection: textDirection }]}>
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
                <Text style={[styles.consentText, { color: colors.foreground, writingDirection: textDirection }]}>
                  {text.acceptPrice}
                </Text>
              </Pressable>
            ) : null}

            {submitError ? (
              <View style={[styles.errorCard, { backgroundColor: colors.secondary }]}>
                <MaterialCommunityIcons name="alert-circle-outline" size={18} color={colors.primary} />
                <Text style={[styles.blockerLine, { color: colors.foreground, writingDirection: textDirection }]}>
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
                <Text style={[styles.confirmText, { color: colors.card }]}>{text.signIn}</Text>
              </Pressable>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: !canSubmit }}
                disabled={!canSubmit}
                onPress={onConfirm}
                style={[
                  styles.confirmButton,
                  { backgroundColor: colors.foreground, opacity: canSubmit ? 1 : 0.5 },
                ]}
                testID="checkout-confirm"
              >
                {isSubmitting ? (
                  <ActivityIndicator color={colors.card} size="small" />
                ) : (
                  <>
                    <MaterialCommunityIcons name="check-circle-outline" size={20} color={colors.card} />
                    <Text style={[styles.confirmText, { color: colors.card }]}>
                      {canSubmit ? text.confirm : text.blocked}
                    </Text>
                  </>
                )}
              </Pressable>
            )}
            {!canSubmit && authenticated && !isSubmitting && !order ? (
              <Text style={[styles.footerHint, { color: colors.mutedForeground, writingDirection: textDirection }]}>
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
  headerButton: { width: 38, height: 38, borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  headerSpacer: { width: 38, height: 38 },
  headerTitle: { flex: 1, textAlign: 'center', fontFamily: 'Inter_700Bold', fontSize: 17 },
  content: { paddingHorizontal: 18, paddingTop: 16, gap: 12 },
  sectionCard: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 21, paddingHorizontal: 15, paddingVertical: 13, gap: 11 },
  sectionHeader: { alignItems: 'center', justifyContent: 'space-between', minHeight: 27 },
  addressHeaderActions: { alignItems: 'center', gap: 10 },
  sectionTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 14, lineHeight: 20 },
  textAction: { minHeight: 28, justifyContent: 'center' },
  textActionLabel: { fontFamily: 'Inter_500Medium', fontSize: 11 },
  productRow: { minHeight: 64, alignItems: 'center', gap: 10, borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: 6 },
  productText: { flex: 1, gap: 3 },
  productName: { fontFamily: 'Inter_500Medium', fontSize: 12, lineHeight: 17 },
  productMeta: { fontFamily: 'Inter_400Regular', fontSize: 10, lineHeight: 14 },
  productPrice: { fontFamily: 'Inter_600SemiBold', fontSize: 11, minWidth: 54, textAlign: 'left' },
  productImageFrame: { width: 44, height: 44, borderRadius: 13, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  productImage: { width: '100%', height: '100%' },
  addressRow: { minHeight: 76, borderWidth: StyleSheet.hairlineWidth, borderRadius: 17, padding: 9, alignItems: 'center', gap: 9 },
  addressIcon: { width: 36, height: 36, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  addressCopy: { flex: 1, minWidth: 0, gap: 3 },
  addressName: { fontFamily: 'Inter_600SemiBold', fontSize: 12, lineHeight: 17 },
  addressMeta: { fontFamily: 'Inter_400Regular', fontSize: 9, lineHeight: 13 },
  addressActions: { alignItems: 'center', gap: 5 },
  smallAction: { width: 25, height: 25, alignItems: 'center', justifyContent: 'center' },
  addressChoice: { minHeight: 43, borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, alignItems: 'center', gap: 8, paddingHorizontal: 10 },
  addressChoiceText: { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 10, textAlign: 'left' },
  methodOptionGroup: { gap: 6 },
  methodRow: { minHeight: 58, borderWidth: StyleSheet.hairlineWidth, borderRadius: 15, padding: 9, alignItems: 'center', gap: 8 },
  pickupOption: { minHeight: 48, borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, padding: 9, alignItems: 'center', gap: 8 },
  methodIcon: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  methodCopy: { flex: 1, gap: 2 },
  methodTitle: { fontFamily: 'Inter_500Medium', fontSize: 12 },
  methodMeta: { fontFamily: 'Inter_400Regular', fontSize: 9, lineHeight: 13 },
  methodPrice: { fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  pendingText: { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 17 },
  invoiceRow: { minHeight: 28, alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  invoiceLabel: { fontFamily: 'Inter_400Regular', fontSize: 11 },
  invoiceValue: { fontFamily: 'Inter_500Medium', fontSize: 11 },
  invoiceTotal: { minHeight: 42, alignItems: 'center', justifyContent: 'space-between', borderTopWidth: StyleSheet.hairlineWidth, marginTop: 3, paddingTop: 9, gap: 10 },
  totalLabel: { fontFamily: 'Inter_700Bold', fontSize: 14 },
  totalValue: { fontFamily: 'Inter_700Bold', fontSize: 15 },
  blockersCard: { borderRadius: 16, padding: 12, gap: 7 },
  blockerHeading: { alignItems: 'center', gap: 7 },
  blockerTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  blockerLine: { fontFamily: 'Inter_400Regular', fontSize: 10, lineHeight: 15 },
  consentRow: { minHeight: 44, alignItems: 'center', gap: 8 },
  consentText: { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 17 },
  errorCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 11, borderRadius: 12 },
  signInBox: { borderRadius: 16, padding: 12, gap: 10 },
  signInCopy: { gap: 4 },
  helperText: { fontFamily: 'Inter_400Regular', fontSize: 10, lineHeight: 15 },
  signInButton: { minHeight: 41, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  signInButtonText: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 18, paddingTop: 10, gap: 5 },
  confirmButton: { minHeight: 48, borderRadius: 13, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
  confirmText: { fontFamily: 'Inter_700Bold', fontSize: 13 },
  footerHint: { textAlign: 'center', fontFamily: 'Inter_400Regular', fontSize: 9, lineHeight: 13 },
  stateWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 11, paddingHorizontal: 26 },
  stateTitle: { fontFamily: 'Inter_700Bold', fontSize: 16, textAlign: 'center' },
  stateText: { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 17 },
  retryButton: { minWidth: 130, minHeight: 42, paddingHorizontal: 15, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  retryText: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  orderSuccess: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 22, padding: 21, alignItems: 'center', gap: 9, marginTop: 25 },
  orderIcon: { width: 53, height: 53, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 5 },
  orderReference: { fontFamily: 'Inter_500Medium', fontSize: 12 },
  orderNote: { fontFamily: 'Inter_400Regular', fontSize: 11, textAlign: 'center' },
  cancelOrderButton: { minHeight: 42, minWidth: 150, borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 15, marginTop: 8 },
  cancelOrderText: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
});
