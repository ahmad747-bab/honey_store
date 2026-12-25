import { MaterialCommunityIcons } from '@expo/vector-icons';
import { formatSypAmount } from '@workspace/api-client-react';
import type { CartResult, CheckoutSummary, DeliveryAddress } from '@workspace/api-client-react';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AddressSection } from '@/components/checkout/AddressSection';
import { CheckoutSkeleton, HexBadge, type IconName } from '@/components/checkout/CheckoutKit';
import { CheckoutProgress } from '@/components/checkout/CheckoutProgress';
import { ItemsSection } from '@/components/checkout/ItemsSection';
import { PaymentSection } from '@/components/checkout/PaymentSection';
import { Receipt } from '@/components/checkout/Receipt';
import { SlideToConfirm } from '@/components/checkout/SlideToConfirm';
import { HoneycombBackground } from '@/components/HoneycombBackground';
import { Reveal } from '@/components/motion/Reveal';
import { PerkButton, usePerkText } from '@/components/PerkScreen';
import { useColors } from '@/hooks/useColors';
import { checkoutTotals } from '@/lib/checkout-totals';
import { nativeDriver } from '@/lib/motion';

type Props = {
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
  pendingProductIds: string[];
  isSubmitting: boolean;
  isDone: boolean;
  submitError: string | null;
  onBack: () => void;
  onRetry: () => void;
  onShop: () => void;
  onSignIn: () => void;
  onAddAddress: () => void;
  onSelectAddress: (id: string) => void;
  onEditAddress: (address: DeliveryAddress) => void;
  onEditDelivery: () => void;
  onSelectPayment: (code: string) => void;
  onQuantity: (productId: string, quantity: number) => void;
  onRemove: (productId: string) => void;
  onAcceptPriceChanges: (accepted: boolean) => void;
  onConfirm: () => void;
};

type Anchor = 'address' | 'payment' | 'items' | 'price';

/** The whole order on one page: address, payment, products, bill, and one slide to send it. */
export function CheckoutScreenView(props: Props) {
  const { authenticated, summary, guestCart, selectedAddressId, selectedDeliveryCode, selectedPaymentCode, acceptPriceChanges, isSubmitting, isDone } = props;
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t, row, locale, isArabic, writing, align } = usePerkText();
  const scroller = useRef<ScrollViewInstance>(null);
  const offsets = useRef<Partial<Record<Anchor, number>>>({});
  const [footerHeight, setFooterHeight] = useState(170);

  const cart = authenticated ? summary?.cart ?? null : guestCart;
  const address = summary?.addresses.find((entry) => entry.id === selectedAddressId) ?? null;
  const delivery = summary?.deliveryMethods.find((entry) => entry.code === selectedDeliveryCode && entry.isAvailable) ?? null;
  const payment = summary?.paymentMethods.find((entry) => entry.code === selectedPaymentCode) ?? null;
  const pickupReady = delivery?.kind !== 'pickup' || delivery.pickupLocations.some((place) => place.id === props.selectedPickupLocationId);
  const blockers: string[] = summary?.blockers ?? [];
  const priceChanged = blockers.includes('PRICE_CHANGED');
  const itemProblem = blockers.some((code) =>
    ['OUT_OF_STOCK', 'INSUFFICIENT_STOCK', 'PRODUCT_UNAVAILABLE', 'SAMPLE_PRODUCT', 'PRICE_UNVERIFIED', 'PRICE_UNAVAILABLE', 'STOCK_UNKNOWN'].includes(code),
  );
  const totals = cart ? checkoutTotals(cart) : null;
  const total = delivery?.estimatedTotalSyp ?? totals?.total ?? null;
  const deliveryFee = delivery?.feeSyp ?? null;

  const goTo = (anchor: Anchor) => scroller.current?.scrollTo({ y: Math.max(0, (offsets.current[anchor] ?? 0) - 10), animated: true });
  // The first thing that still stops the order, and where a touch on the locked button leads.
  const missing: { label: string; go: () => void } | null = !address
    ? { label: t('ضيف عنوان التوصيل أول', 'Add a delivery address first'), go: () => { goTo('address'); props.onAddAddress(); } }
    : !delivery || !pickupReady
      ? { label: t('اختر طريقة التوصيل', 'Choose a delivery method'), go: () => goTo('address') }
      : !payment
        ? { label: t('اختر كيف بدك تدفع', 'Choose how to pay'), go: () => goTo('payment') }
        : itemProblem || !totals
          ? { label: t('في منتج بدو تعديل', 'A product needs your attention'), go: () => goTo('items') }
          : priceChanged && !acceptPriceChanges
            ? { label: t('وافق على السعر الجديد', 'Accept the new price'), go: () => goTo('price') }
            : blockers.some((code) => code !== 'PRICE_CHANGED')
              ? { label: t('ما فينا نأكّد الطلب هلأ', 'The order cannot be confirmed now'), go: props.onRetry }
              : null;
  const updating = props.pendingProductIds.length > 0;

  const anchor = (key: Anchor) => (event: { nativeEvent: { layout: { y: number } } }) => {
    offsets.current[key] = event.nativeEvent.layout.y;
  };

  const steps = [
    { key: 'address', label: t('العنوان', 'Address'), icon: 'map-marker' as IconName, done: Boolean(address), onPress: () => goTo('address') },
    { key: 'payment', label: t('الدفع', 'Payment'), icon: 'wallet' as IconName, done: Boolean(payment), onPress: () => goTo('payment') },
    { key: 'confirm', label: t('التأكيد', 'Confirm'), icon: 'bee' as IconName, done: isSubmitting || isDone },
  ];

  const full = Boolean(cart && cart.items.length > 0);
  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]} testID="checkout-screen">
      <HoneycombBackground />
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 14) + 6, flexDirection: row }]}>
        <Pressable
          accessibilityLabel={t('رجوع', 'Back')}
          accessibilityRole="button"
          hitSlop={8}
          onPress={props.onBack}
          style={[styles.back, { backgroundColor: colors.card, borderColor: colors.border }]}
          testID="checkout-back"
        >
          <MaterialCommunityIcons color={colors.foreground} name={isArabic ? 'arrow-right' : 'arrow-left'} size={20} />
        </Pressable>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.foreground }]}>{t('إتمام الطلب', 'Checkout')}</Text>
        <View style={styles.backSpace} />
      </View>

      {props.isLoading ? (
        <CheckoutSkeleton />
      ) : props.error ? (
        <StateMessage
          action={{ label: t('جرّب مرة تانية', 'Try again'), icon: 'refresh', onPress: props.onRetry, testID: 'checkout-retry' }}
          icon="wifi-off"
          note={props.error}
          title={t('ما قدرنا نجيب تفاصيل طلبك', 'We could not load your order')}
        />
      ) : !full ? (
        isSubmitting || isDone ? (
          <CheckoutSkeleton />
        ) : (
          <StateMessage
            action={{ label: t('يلا نتسوّق', 'Start shopping'), icon: 'storefront-outline', onPress: props.onShop, testID: 'checkout-shop' }}
            icon="basket-outline"
            note={t('ضيف شي بتحبه وارجع كمّل طلبك من هون.', 'Add something you like, then finish your order here.')}
            title={t('سلتك فاضية', 'Your cart is empty')}
          />
        )
      ) : (
        <>
          {authenticated ? <CheckoutProgress steps={steps} /> : null}
          <ScrollView
            contentContainerStyle={[styles.content, { paddingBottom: footerHeight + 18 }]}
            keyboardShouldPersistTaps="handled"
            ref={scroller}
            showsVerticalScrollIndicator={false}
          >
            {!authenticated ? (
              <Reveal>
                <View style={[styles.guest, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <HexBadge icon="account" size={52} />
                  <Text style={[styles.guestTitle, { color: colors.foreground }]}>{t('سجّل دخولك لتكمّل', 'Sign in to continue')}</Text>
                  <Text style={[styles.guestNote, { color: colors.mutedForeground }]}>
                    {t('سلتك محفوظة، وبترجع لهالصفحة بعد الدخول.', 'Your cart is saved, and you come back here after signing in.')}
                  </Text>
                </View>
              </Reveal>
            ) : null}

            {authenticated && summary ? (
              <>
                <View onLayout={anchor('address')}>
                  <Reveal>
                    <AddressSection
                      addresses={summary.addresses}
                      canChangeDelivery={summary.deliveryMethods.length > 1 || delivery?.kind === 'pickup'}
                      delivery={delivery}
                      onAdd={props.onAddAddress}
                      onChangeDelivery={props.onEditDelivery}
                      onEdit={props.onEditAddress}
                      onSelect={props.onSelectAddress}
                      selected={address}
                    />
                  </Reveal>
                </View>
                <View onLayout={anchor('payment')}>
                  <Reveal index={1}>
                    <PaymentSection methods={summary.paymentMethods} onSelect={props.onSelectPayment} selectedCode={selectedPaymentCode} />
                  </Reveal>
                </View>
              </>
            ) : null}

            {cart ? (
              <View onLayout={anchor('items')}>
                <Reveal index={2}>
                  <ItemsSection
                    itemCount={cart.itemCount}
                    items={cart.items}
                    locked={isSubmitting || isDone}
                    onQuantity={props.onQuantity}
                    onRemove={props.onRemove}
                    pendingIds={props.pendingProductIds}
                  />
                </Reveal>
              </View>
            ) : null}

            {priceChanged ? (
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: acceptPriceChanges }}
                onLayout={anchor('price')}
                onPress={() => props.onAcceptPriceChanges(!acceptPriceChanges)}
                style={[styles.consent, { flexDirection: row, backgroundColor: colors.card, borderColor: colors.primary }]}
                testID="checkout-accept-price-change"
              >
                <MaterialCommunityIcons color={colors.primary} name={acceptPriceChanges ? 'checkbox-marked' : 'checkbox-blank-outline'} size={26} />
                <Text style={[styles.consentText, { color: colors.foreground, textAlign: align, writingDirection: writing }]}>
                  {t('تغيّر سعر منتج بطلبك. موافق كمّل بالسعر الجديد.', 'A price in your order changed. I accept the new price.')}
                </Text>
              </Pressable>
            ) : null}

            {totals ? (
              <Reveal index={3}>
                <Receipt
                  deliveryFee={deliveryFee}
                  rewardPercent={cart?.hiveReward?.percent ?? null}
                  total={total ?? totals.total}
                  totals={totals}
                />
              </Reveal>
            ) : null}

            {authenticated ? (
              <View style={[styles.promise, { flexDirection: row }]}>
                <MaterialCommunityIcons color={colors.link} name="shield-check-outline" size={19} />
                <Text style={[styles.promiseText, { color: colors.mutedForeground, textAlign: align, writingDirection: writing }]}>
                  {t('فيك تلغي الطلب من «طلباتي» لحد ما يبلّش المتجر تجهيزه.', 'You can cancel from “My orders” until the store starts preparing it.')}
                </Text>
              </View>
            ) : null}
          </ScrollView>

          <View onLayout={(event) => setFooterHeight(event.nativeEvent.layout.height)} style={styles.footer}>
            <LinearGradient colors={['#5a2a0c', '#3a1a08', '#241007']} style={[styles.footerFill, { paddingBottom: Math.max(insets.bottom, 14) + 4 }]}>
              {props.submitError ? (
                <View accessibilityLiveRegion="polite" accessibilityRole="alert" style={[styles.error, { flexDirection: row }]} testID="checkout-error">
                  <MaterialCommunityIcons color="#7a1414" name="alert-circle" size={19} />
                  <Text style={[styles.errorText, { textAlign: align, writingDirection: writing }]}>{props.submitError}</Text>
                </View>
              ) : null}
              <View style={[styles.totalRow, { flexDirection: row }]}>
                <View style={styles.flex}>
                  <Text style={[styles.totalLabel, { textAlign: align, writingDirection: writing }]}>{t('الإجمالي', 'Total')}</Text>
                  {deliveryFee === null ? (
                    <Text style={[styles.totalNote, { textAlign: align, writingDirection: writing }]}>{t('بدون رسوم التوصيل', 'Delivery fee not included')}</Text>
                  ) : null}
                </View>
                <TotalAmount faded={updating} value={total === null ? '—' : formatSypAmount(total, locale)} writing={writing} />
              </View>
              {authenticated ? (
                <SlideToConfirm
                  busy={isSubmitting}
                  busyLabel={isDone ? t('وصل طلبك!', 'Order sent!') : t('عم نبعت طلبك…', 'Sending your order…')}
                  done={isDone}
                  label={missing ? missing.label : updating ? t('عم نحدّث طلبك…', 'Updating your order…') : t('اسحب النحلة لتأكيد الطلب', 'Slide the bee to order')}
                  onBlocked={() => missing?.go()}
                  onConfirm={props.onConfirm}
                  ready={isSubmitting || isDone || (!missing && !updating)}
                />
              ) : (
                <PerkButton icon="login" label={t('سجّل الدخول للمتابعة', 'Sign in to continue')} onPress={props.onSignIn} testID="checkout-sign-in" />
              )}
            </LinearGradient>
          </View>
        </>
      )}
    </View>
  );
}

/** The amount to pay; it pops a little when a quantity changes it. */
function TotalAmount({ value, faded, writing }: { value: string; faded: boolean; writing: 'rtl' | 'ltr' }) {
  const [pop] = useState(() => new Animated.Value(1));
  const previous = useRef(value);
  useEffect(() => {
    if (previous.current === value) return;
    previous.current = value;
    pop.setValue(1.14);
    Animated.spring(pop, { toValue: 1, speed: 12, bounciness: 12, useNativeDriver: nativeDriver }).start();
  }, [pop, value]);
  return (
    <Animated.Text
      accessibilityLiveRegion="polite"
      style={[styles.total, { opacity: faded ? 0.55 : 1, writingDirection: writing, transform: [{ scale: pop }] }]}
      testID="checkout-total"
    >
      {value}
    </Animated.Text>
  );
}

function StateMessage({ icon, title, note, action }: { icon: IconName; title: string; note: string; action: { label: string; icon: IconName; onPress: () => void; testID: string } }) {
  const colors = useColors();
  return (
    <View style={styles.state}>
      <HexBadge icon={icon} size={84} />
      <Text style={[styles.guestTitle, { color: colors.foreground }]}>{title}</Text>
      <Text style={[styles.guestNote, { color: colors.mutedForeground }]}>{note}</Text>
      <View style={styles.stateAction}>
        <PerkButton icon={action.icon} label={action.label} onPress={action.onPress} testID={action.testID} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, minHeight: '100%' },
  flex: { flex: 1, minWidth: 0 },
  header: { alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 10 },
  back: { width: 42, height: 42, borderRadius: 21, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  backSpace: { width: 42 },
  title: { flex: 1, textAlign: 'center', fontFamily: 'ElMessiri_700Bold', fontSize: 21, lineHeight: 32 },
  content: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 4, gap: 14 },
  guest: { alignItems: 'center', gap: 6, borderRadius: 24, borderWidth: StyleSheet.hairlineWidth, padding: 18 },
  guestTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 19, lineHeight: 30, textAlign: 'center' },
  guestNote: { fontFamily: 'Cairo_400Regular', fontSize: 13.5, lineHeight: 23, textAlign: 'center' },
  consent: { minHeight: 58, alignItems: 'center', gap: 10, borderRadius: 18, borderWidth: 1.5, paddingHorizontal: 14, paddingVertical: 10 },
  consentText: { flex: 1, fontFamily: 'Cairo_600SemiBold', fontSize: 13.5, lineHeight: 22 },
  promise: { alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 8 },
  promiseText: { flexShrink: 1, fontFamily: 'Cairo_400Regular', fontSize: 12.5, lineHeight: 21 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  footerFill: { borderTopLeftRadius: 28, borderTopRightRadius: 28, borderTopWidth: 1.6, borderColor: 'rgba(242,165,22,0.75)', paddingHorizontal: 18, paddingTop: 12, gap: 10 },
  totalRow: { alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  totalLabel: { fontFamily: 'Cairo_600SemiBold', fontSize: 14, lineHeight: 22, color: '#ffefcc' },
  totalNote: { fontFamily: 'Cairo_400Regular', fontSize: 11.5, lineHeight: 18, color: '#e6c894' },
  total: { fontFamily: 'Cairo_700Bold', fontSize: 23, lineHeight: 36, color: '#ffd361' },
  error: { alignItems: 'center', gap: 8, borderRadius: 14, backgroundColor: '#ffe3dc', paddingHorizontal: 12, paddingVertical: 9 },
  errorText: { flex: 1, fontFamily: 'Cairo_600SemiBold', fontSize: 13, lineHeight: 21, color: '#7a1414' },
  state: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 30, paddingBottom: 70 },
  stateAction: { alignSelf: 'stretch', marginTop: 12 },
});
