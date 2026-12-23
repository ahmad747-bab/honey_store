import { useState } from 'react';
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
import type { CartResult } from '@workspace/api-client-react';
import { formatSypAmount } from '@workspace/api-client-react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { resolveCatalogImage } from '@/lib/guestHomeCatalog';
import { HoneycombBackground } from '@/components/HoneycombBackground';
import {
  GuestBottomNavigation,
  type GuestNavigationTab,
} from '@/components/GuestBottomNavigation';

export type CartScreenViewProps = {
  locale: 'ar' | 'en';
  cart: CartResult | null;
  isLoading?: boolean;
  error?: string | null;
  notice?: string | null;
  showNoticeRetry?: boolean;
  pendingProductIds?: string[];
  onRetry?: () => void;
  onIncrease: (productId: string) => void;
  onDecrease: (productId: string) => void;
  onRemove: (productId: string) => void;
  onNavigate: (tab: GuestNavigationTab) => void;
  onCheckout: () => void;
};

const copy = {
  ar: {
    title: 'سلة التسوق',
    emptyTitle: 'سلتك فارغة',
    emptyBody: 'تصفّح المنتجات وأضف ما يناسبك إلى سلتك.',
    browse: 'مواصلة التسوق',
    retry: 'إعادة المحاولة',
    loading: 'جارٍ تحميل السلة',
    loadError: 'تعذر تحميل السلة الآن.',
    items: 'المنتجات',
    sample: 'عينة بيانات',
    subtotal: 'المجموع الفرعي',
    delivery: 'رسوم التوصيل',
    pending: 'تُحدد لاحقًا',
    checkoutUnavailable: 'تأكيد الطلب ينتظر اكتمال بياناته',
    checkoutNote: 'يمكنك مراجعة العنوان والبيانات؛ لن ينشأ طلب قبل التحقق من السعر والمخزون والتوصيل والدفع.',
    checkoutButton: 'المتابعة لإتمام الطلب',
    priceChanged: 'تغيّر السعر. راجع السعر المحدّث قبل المتابعة.',
    PRICE_UNVERIFIED: 'تعذّر التحقق من عملة السعر؛ السعر غير معروض.',
    PRICE_UNAVAILABLE: 'السعر غير متاح حاليًا.',
    STOCK_UNKNOWN: 'توفر المخزون غير مؤكد.',
    OUT_OF_STOCK: 'هذا المنتج غير متوفر حاليًا.',
    INSUFFICIENT_STOCK: 'الكمية تتجاوز المخزون المتاح.',
    PRODUCT_UNAVAILABLE: 'هذا المنتج غير متاح حاليًا.',
    remove: 'إزالة المنتج',
    decrease: 'تقليل الكمية',
    increase: 'زيادة الكمية',
    unavailablePrice: 'السعر غير متاح',
    weight: (value: number, unit: string) => `${value} ${unit}`,
  },
  en: {
    title: 'Shopping cart',
    emptyTitle: 'Your cart is empty',
    emptyBody: 'Browse the products and add something to your cart.',
    browse: 'Continue shopping',
    retry: 'Try again',
    loading: 'Loading your cart',
    loadError: 'Your cart could not be loaded right now.',
    items: 'Items',
    sample: 'Sample data',
    subtotal: 'Subtotal',
    delivery: 'Delivery fee',
    pending: 'To be determined',
    checkoutUnavailable: 'Order confirmation is waiting on verified details',
    checkoutNote: 'Review the address and details; no order is created until price, stock, delivery, and payment are verified.',
    checkoutButton: 'Continue to checkout',
    priceChanged: 'The price changed. Review the updated price before proceeding.',
    PRICE_UNVERIFIED: 'The price currency could not be verified; no price is shown.',
    PRICE_UNAVAILABLE: 'Price is currently unavailable.',
    STOCK_UNKNOWN: 'Stock availability is unconfirmed.',
    OUT_OF_STOCK: 'This product is currently out of stock.',
    INSUFFICIENT_STOCK: 'The quantity exceeds available stock.',
    PRODUCT_UNAVAILABLE: 'This product is currently unavailable.',
    remove: 'Remove product',
    decrease: 'Decrease quantity',
    increase: 'Increase quantity',
    unavailablePrice: 'Price unavailable',
    weight: (value: number, unit: string) => `${value} ${unit}`,
  },
} as const;

export function CartScreenView({
  locale,
  cart,
  isLoading = false,
  error = null,
  notice = null,
  showNoticeRetry = false,
  pendingProductIds = [],
  onRetry,
  onIncrease,
  onDecrease,
  onRemove,
  onNavigate,
  onCheckout,
}: CartScreenViewProps) {
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const isArabic = locale === 'ar';
  const text = copy[locale];
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const verifiedCurrency = cart?.currencyCode === 'SYP';
  const amount = (value: string | null | undefined) =>
    verifiedCurrency && value !== null && value !== undefined
      ? formatSypAmount(value, locale)
      : text.unavailablePrice;

  const direction = isArabic ? 'row-reverse' : 'row';
  const webTopInset = Platform.OS === 'web' ? 0 : insets.top;
  const bottomInset =
    Platform.OS === 'web' ? Math.max(insets.bottom, 34) : insets.bottom;

  const renderLoading = () => (
    <View style={styles.stateWrap} accessibilityRole="progressbar">
      <View style={[styles.skeletonTitle, { backgroundColor: colors.secondary }]} />
      {[0, 1, 2].map((index) => (
        <View
          key={index}
          style={[
            styles.skeletonCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <View style={[styles.skeletonImage, { backgroundColor: colors.secondary }]} />
          <View style={styles.skeletonLines}>
            <View style={[styles.skeletonLine, { backgroundColor: colors.secondary }]} />
            <View style={[styles.skeletonLineShort, { backgroundColor: colors.secondary }]} />
            <View style={[styles.skeletonLineShort, { backgroundColor: colors.secondary }]} />
          </View>
        </View>
      ))}
      <Text style={[styles.stateCaption, { color: colors.mutedForeground }]}>{text.loading}</Text>
    </View>
  );

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <HoneycombBackground />
      <View
        style={[
          styles.header,
          {
            borderBottomColor: colors.border,
            paddingTop: webTopInset + 8,
            flexDirection: direction,
          },
        ]}
      >
        <Text
          accessibilityRole="header"
          style={[
            styles.headerTitle,
            { color: colors.foreground, writingDirection: isArabic ? 'rtl' : 'ltr' },
          ]}
        >
          {text.title}
        </Text>
        {cart && !isLoading ? (
          <View style={[styles.countPill, { backgroundColor: colors.secondary }]}>
            <Text
              style={[
                styles.countText,
                { color: colors.foreground, writingDirection: isArabic ? 'rtl' : 'ltr' },
              ]}
            >
              {cart.itemCount}
            </Text>
          </View>
        ) : null}
      </View>

      {isLoading ? (
        renderLoading()
      ) : error ? (
        <View style={styles.stateWrap}>
          <View style={[styles.stateIcon, { backgroundColor: colors.secondary }]}>
            <MaterialCommunityIcons name="cloud-alert-outline" size={29} color={colors.primary} />
          </View>
          <Text style={[styles.stateTitle, { color: colors.foreground }]}>{text.loadError}</Text>
          <Text
            style={[
              styles.errorText,
              { color: colors.mutedForeground, writingDirection: isArabic ? 'rtl' : 'ltr' },
            ]}
          >
            {error}
          </Text>
          {onRetry ? (
            <Pressable
              accessibilityRole="button"
              onPress={onRetry}
              style={[styles.primaryButton, { backgroundColor: colors.foreground }]}
              testID="cart-retry"
            >
              <Text style={[styles.primaryButtonText, { color: colors.card }]}>{text.retry}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : !cart || cart.items.length === 0 ? (
        <View style={styles.stateWrap}>
          <View style={[styles.stateIcon, { backgroundColor: colors.secondary }]}>
            <MaterialCommunityIcons name="basket-outline" size={31} color={colors.primary} />
          </View>
          <Text style={[styles.stateTitle, { color: colors.foreground }]}>{text.emptyTitle}</Text>
          <Text
            style={[
              styles.stateBody,
              { color: colors.mutedForeground, writingDirection: isArabic ? 'rtl' : 'ltr' },
            ]}
          >
            {text.emptyBody}
          </Text>
          {notice ? (
            <View style={[styles.warningBox, { backgroundColor: colors.secondary }]}>
              <MaterialCommunityIcons name="information-outline" size={15} color={colors.primary} />
              <Text
                style={[
                  styles.warningText,
                  { color: colors.foreground, writingDirection: isArabic ? 'rtl' : 'ltr' },
                ]}
              >
                {notice}
              </Text>
            </View>
          ) : null}
          <Pressable
            accessibilityRole="button"
            onPress={() => onNavigate('categories')}
            style={[styles.primaryButton, { backgroundColor: colors.foreground }]}
            testID="cart-browse-empty"
          >
            <Text style={[styles.primaryButtonText, { color: colors.card }]}>{text.browse}</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: bottomInset + 22 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {notice ? (
            <View style={[styles.warningBox, { backgroundColor: colors.secondary }]}>
              <MaterialCommunityIcons name="information-outline" size={15} color={colors.primary} />
              <Text
                style={[
                  styles.warningText,
                  { color: colors.foreground, writingDirection: isArabic ? 'rtl' : 'ltr' },
                ]}
              >
                {notice}
              </Text>
            </View>
          ) : null}
          {showNoticeRetry && onRetry ? (
            <Pressable
              accessibilityRole="button"
              onPress={onRetry}
              style={[
                styles.noticeRetryButton,
                {
                  alignSelf: isArabic ? 'flex-end' : 'flex-start',
                  borderColor: colors.border,
                  backgroundColor: colors.card,
                },
              ]}
              testID="cart-merge-retry"
            >
              <Text style={[styles.noticeRetryText, { color: colors.foreground }]}>
                {text.retry}
              </Text>
            </Pressable>
          ) : null}
          <View style={styles.itemsHeader}>
            <Text
              style={[
                styles.sectionLabel,
                { color: colors.mutedForeground, writingDirection: isArabic ? 'rtl' : 'ltr' },
              ]}
            >
              {text.items}
            </Text>
            <View style={[styles.sectionRule, { backgroundColor: colors.border }]} />
          </View>

          {cart.items.map((item) => {
                    const isPending = pendingProductIds.includes(item.productId);
            const name = isArabic ? item.nameAr : item.nameEn;
            const imageSource = resolveCatalogImage(item.imageRef);
            const imageFailed = failedImages[item.productId] ?? false;
            const weightUnit =
              isArabic && item.weightUnit === 'g'
                ? 'جم'
                : isArabic && item.weightUnit === 'kg'
                  ? 'كجم'
                  : item.weightUnit;
            const messages: string[] = [];
            if (item.priceChanged) messages.push(text.priceChanged);
            if (!verifiedCurrency) messages.push(text.PRICE_UNVERIFIED);
            item.issueCodes.forEach((code) => {
              if (code in text) messages.push(text[code as keyof typeof text] as string);
            });
            const uniqueMessages = [...new Set(messages)];

            return (
              <View
                key={item.productId}
                style={[
                  styles.itemCard,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                  },
                ]}
                testID={`cart-item-${item.productId}`}
              >
                <View style={[styles.itemMain, { flexDirection: direction }]}>
                  <View style={styles.imageFrame}>
                    {imageSource && !imageFailed ? (
                      <Image
                        accessibilityLabel={name}
                        onError={() =>
                          setFailedImages((current) => ({ ...current, [item.productId]: true }))
                        }
                        resizeMode="cover"
                        source={imageSource}
                        style={styles.productImage}
                      />
                    ) : (
                      <View style={[styles.imageFallback, { backgroundColor: colors.secondary }]}>
                        <MaterialCommunityIcons
                          name="hexagon-outline"
                          size={29}
                          color={colors.mutedForeground}
                        />
                      </View>
                    )}
                  </View>

                  <View style={styles.itemDetails}>
                    <Text
                      numberOfLines={2}
                      style={[
                        styles.productName,
                        { color: colors.foreground, writingDirection: isArabic ? 'rtl' : 'ltr' },
                      ]}
                    >
                      {name}
                    </Text>
                    {item.weight !== null && item.weight > 0 ? (
                      <Text
                        style={[
                          styles.productMeta,
                          { color: colors.mutedForeground, writingDirection: isArabic ? 'rtl' : 'ltr' },
                        ]}
                      >
                        {text.weight(item.weight, weightUnit)}
                      </Text>
                    ) : null}
                    {item.isSample ? (
                      <Text
                        style={[
                          styles.sampleTag,
                          { color: colors.mutedForeground, writingDirection: isArabic ? 'rtl' : 'ltr' },
                        ]}
                      >
                        {text.sample}
                      </Text>
                    ) : null}

                    <View style={[styles.quantityRow, { flexDirection: direction }]}>
                      <View
                        style={[
                          styles.quantityControl,
                          { borderColor: colors.border, flexDirection: 'row' },
                        ]}
                      >
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={text.decrease}
                          accessibilityState={{ disabled: item.quantity <= 1 || isPending, busy: isPending }}
                          disabled={item.quantity <= 1 || isPending}
                          onPress={() => onDecrease(item.productId)}
                          style={styles.quantityButton}
                          testID={`cart-decrease-${item.productId}`}
                        >
                          <MaterialCommunityIcons
                            name="minus"
                            size={16}
                            color={item.quantity <= 1 || isPending ? colors.mutedForeground : colors.foreground}
                          />
                        </Pressable>
                        {isPending ? (
                          <ActivityIndicator
                            accessibilityLabel={isArabic ? 'جارٍ تحديث الكمية' : 'Updating quantity'}
                            size="small"
                            color={colors.foreground}
                          />
                        ) : (
                          <Text
                            accessibilityLabel={`${item.quantity}`}
                            style={[styles.quantityValue, { color: colors.foreground }]}
                          >
                            {item.quantity}
                          </Text>
                        )}
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={text.increase}
                          accessibilityState={{ disabled: !item.canIncrease || isPending, busy: isPending }}
                          disabled={!item.canIncrease || isPending}
                          onPress={() => onIncrease(item.productId)}
                          style={styles.quantityButton}
                          testID={`cart-increase-${item.productId}`}
                        >
                          <MaterialCommunityIcons
                            name="plus"
                            size={16}
                            color={item.canIncrease && !isPending ? colors.foreground : colors.mutedForeground}
                          />
                        </Pressable>
                      </View>
                      <Text
                        style={[
                          styles.linePrice,
                          { color: colors.foreground, writingDirection: isArabic ? 'rtl' : 'ltr' },
                        ]}
                      >
                        {item.issueCodes.includes('PRICE_UNVERIFIED')
                          ? text.unavailablePrice
                          : amount(item.lineTotalSyp ?? item.unitPriceSyp)}
                      </Text>
                    </View>
                  </View>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${text.remove}: ${name}`}
                    accessibilityState={{ disabled: isPending, busy: isPending }}
                    disabled={isPending}
                    onPress={() => onRemove(item.productId)}
                    style={[styles.removeButton, { opacity: isPending ? 0.45 : 1 }]}
                    testID={`cart-remove-${item.productId}`}
                  >
                    <MaterialCommunityIcons name="delete-outline" size={20} color={colors.mutedForeground} />
                  </Pressable>
                </View>

                {uniqueMessages.length > 0 ? (
                  <View style={[styles.warningBox, { backgroundColor: colors.secondary }]}>
                    <MaterialCommunityIcons name="alert-outline" size={15} color={colors.primary} />
                    <Text
                      style={[
                        styles.warningText,
                        { color: colors.foreground, writingDirection: isArabic ? 'rtl' : 'ltr' },
                      ]}
                    >
                      {uniqueMessages.join(' ')}
                    </Text>
                  </View>
                ) : null}
              </View>
            );
          })}

          <View style={[styles.summary, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {cart.subtotalSyp !== null && verifiedCurrency ? (
              <View style={[styles.summaryRow, { flexDirection: direction }]}>
                <Text
                  style={[
                    styles.summaryLabel,
                    { color: colors.mutedForeground, writingDirection: isArabic ? 'rtl' : 'ltr' },
                  ]}
                >
                  {text.subtotal}
                </Text>
                <Text
                  style={[
                    styles.summaryAmount,
                    { color: colors.foreground, writingDirection: isArabic ? 'rtl' : 'ltr' },
                  ]}
                >
                  {formatSypAmount(cart.subtotalSyp, locale)}
                </Text>
              </View>
            ) : null}
            {cart.hiveReward && verifiedCurrency ? (
              <View style={[styles.summaryRow, { flexDirection: direction }]} testID="cart-hive-reward">
                <Text style={[styles.summaryLabel, { color: colors.link, writingDirection: isArabic ? 'rtl' : 'ltr' }]}>
                  {isArabic ? `👑 مكافأة خليتي ${cart.hiveReward.percent}%` : `👑 My hive reward ${cart.hiveReward.percent}%`}
                </Text>
                <Text style={[styles.summaryAmount, { color: colors.link, writingDirection: isArabic ? 'rtl' : 'ltr' }]}>
                  {`−${formatSypAmount(cart.discountSyp, locale)}`}
                </Text>
              </View>
            ) : null}
            <View style={[styles.summaryRow, { flexDirection: direction }]}>
              <Text
                style={[
                  styles.summaryLabel,
                  { color: colors.mutedForeground, writingDirection: isArabic ? 'rtl' : 'ltr' },
                ]}
              >
                {text.delivery}
              </Text>
              <Text
                style={[
                  styles.pendingValue,
                  { color: colors.mutedForeground, writingDirection: isArabic ? 'rtl' : 'ltr' },
                ]}
              >
                {text.pending}
              </Text>
            </View>
            <View style={[styles.checkoutNotice, { borderTopColor: colors.border }]}>
              <MaterialCommunityIcons name="information-outline" size={17} color={colors.primary} />
              <View style={styles.noticeCopy}>
                <Text
                  style={[
                    styles.noticeTitle,
                    { color: colors.foreground, writingDirection: isArabic ? 'rtl' : 'ltr' },
                  ]}
                >
                  {text.checkoutUnavailable}
                </Text>
                <Text
                  style={[
                    styles.noticeBody,
                    { color: colors.mutedForeground, writingDirection: isArabic ? 'rtl' : 'ltr' },
                  ]}
                >
                  {text.checkoutNote}
                </Text>
              </View>
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={text.checkoutButton}
            onPress={onCheckout}
            style={[
              styles.primaryButton,
              { backgroundColor: colors.foreground },
            ]}
            testID="cart-checkout"
          >
            <Text style={[styles.primaryButtonText, { color: colors.card }]}>
              {text.checkoutButton}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => onNavigate('categories')}
            style={[styles.secondaryButton, { borderColor: colors.border, backgroundColor: colors.card }]}
            testID="cart-browse"
          >
            <Text
              style={[
                styles.secondaryButtonText,
                { color: colors.foreground, writingDirection: isArabic ? 'rtl' : 'ltr' },
              ]}
            >
              {text.browse}
            </Text>
          </Pressable>
        </ScrollView>
      )}

      <GuestBottomNavigation
        activeTab="cart"
        bottomInset={bottomInset}
        locale={locale}
        onNavigate={onNavigate}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, minHeight: '100%' },
  header: {
    minHeight: 62,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 21, lineHeight: 29 },
  countPill: { minWidth: 28, height: 28, paddingHorizontal: 8, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  countText: { fontFamily: 'Cairo_600SemiBold', fontSize: 12 },
  content: { paddingHorizontal: 18, paddingTop: 17, gap: 14 },
  itemsHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 1 },
  sectionLabel: { fontFamily: 'Cairo_600SemiBold', fontSize: 12 },
  sectionRule: { flex: 1, height: StyleSheet.hairlineWidth },
  itemCard: {
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 13,
    gap: 10,
    position: 'relative',
    shadowColor: '#3A2818',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.045,
    shadowRadius: 10,
    elevation: 1,
  },
  itemMain: { minHeight: 108, alignItems: 'center', gap: 12 },
  imageFrame: { width: 84, height: 84, borderRadius: 17, overflow: 'hidden' },
  productImage: { width: '100%', height: '100%' },
  imageFallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  itemDetails: { flex: 1, minWidth: 0, alignSelf: 'stretch', justifyContent: 'center', paddingVertical: 5 },
  productName: { fontFamily: 'Cairo_600SemiBold', fontSize: 14, lineHeight: 20 },
  productMeta: { fontFamily: 'Cairo_400Regular', fontSize: 11, lineHeight: 17, marginTop: 2 },
  sampleTag: { fontFamily: 'Cairo_500Medium', fontSize: 9, lineHeight: 14, marginTop: 2 },
  quantityRow: { alignItems: 'center', justifyContent: 'space-between', gap: 7, marginTop: 11 },
  quantityControl: {
    height: 34,
    minWidth: 94,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 3,
  },
  quantityButton: { width: 29, height: 28, alignItems: 'center', justifyContent: 'center', borderRadius: 14 },
  quantityValue: { minWidth: 20, textAlign: 'center', fontFamily: 'Cairo_500Medium', fontSize: 13 },
  linePrice: { fontFamily: 'Cairo_600SemiBold', fontSize: 12, flexShrink: 1, textAlign: 'right' },
  removeButton: { width: 31, height: 34, alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start' },
  warningBox: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    paddingHorizontal: 9,
    paddingVertical: 8,
    borderRadius: 11,
  },
  warningText: { flex: 1, fontFamily: 'Cairo_400Regular', fontSize: 10, lineHeight: 15 },
  noticeRetryButton: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 13,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 11,
  },
  noticeRetryText: { fontFamily: 'Cairo_600SemiBold', fontSize: 12 },
  summary: { borderRadius: 21, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 17, paddingTop: 14, paddingBottom: 13, marginTop: 4 },
  summaryRow: { minHeight: 32, alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  summaryLabel: { fontFamily: 'Cairo_400Regular', fontSize: 13 },
  summaryAmount: { fontFamily: 'Cairo_600SemiBold', fontSize: 14 },
  pendingValue: { fontFamily: 'Cairo_400Regular', fontSize: 12 },
  checkoutNotice: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12, marginTop: 7 },
  noticeCopy: { flex: 1, gap: 4 },
  noticeTitle: { fontFamily: 'Cairo_600SemiBold', fontSize: 12, lineHeight: 18 },
  noticeBody: { fontFamily: 'Cairo_400Regular', fontSize: 10, lineHeight: 15 },
  secondaryButton: { minHeight: 49, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  secondaryButtonText: { fontFamily: 'Cairo_600SemiBold', fontSize: 14 },
  stateWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, paddingBottom: 35, gap: 12 },
  stateIcon: { width: 68, height: 68, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  stateTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 19, textAlign: 'center', lineHeight: 26 },
  stateBody: { fontFamily: 'Cairo_400Regular', fontSize: 13, lineHeight: 21, textAlign: 'center', maxWidth: 290 },
  errorText: { fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 18, textAlign: 'center' },
  primaryButton: { minHeight: 48, minWidth: 190, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, marginTop: 7 },
  primaryButtonText: { fontFamily: 'Cairo_600SemiBold', fontSize: 14 },
  skeletonTitle: { width: 100, height: 14, borderRadius: 7, alignSelf: 'flex-start', marginBottom: 5 },
  skeletonCard: { width: '100%', height: 126, borderRadius: 21, borderWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  skeletonImage: { width: 82, height: 82, borderRadius: 16 },
  skeletonLines: { flex: 1, gap: 11 },
  skeletonLine: { height: 13, width: '75%', borderRadius: 7 },
  skeletonLineShort: { height: 9, width: '48%', borderRadius: 5 },
  stateCaption: { fontFamily: 'Cairo_400Regular', fontSize: 12, marginTop: 4 },
});
