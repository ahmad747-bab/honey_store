import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  formatSypAmount,
  useGetProductFamilyBySlug,
  type CatalogProduct,
} from '@workspace/api-client-react';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CartActionToast, useCartFeedback } from '@/components/CartActionToast';
import { Countdown } from '@/components/Countdown';
import { useColors } from '@/hooks/useColors';
import { cartActionMessage, cartAddSuccessMessage, cartFeedbackKind } from '@/lib/cart-errors';
import { useCabinetChange } from '@/lib/perks';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';
import { useAuth } from '@/providers/AuthProvider';
import { useCart } from '@/providers/CartProvider';

/** The label on every jar holds a link to the store: https://…/p/{product}. */
export function productFromLabel(value: string): string | null {
  return /\/p\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?(?:[?#].*)?$/i.exec(value.trim())?.[1]?.toLowerCase() ?? null;
}

function ScanFrame() {
  const [line] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence(
        [1, 0].map((toValue) =>
          Animated.timing(line, {
            toValue,
            duration: 1700,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: Platform.OS !== 'web',
          }),
        ),
      ),
    );
    loop.start();
    return () => loop.stop();
  }, [line]);
  return (
    <View pointerEvents="none" style={styles.frame}>
      <View style={[styles.corner, { top: 0, left: 0, borderTopWidth: 5, borderLeftWidth: 5, borderTopLeftRadius: 28 }]} />
      <View style={[styles.corner, { top: 0, right: 0, borderTopWidth: 5, borderRightWidth: 5, borderTopRightRadius: 28 }]} />
      <View style={[styles.corner, { bottom: 0, left: 0, borderBottomWidth: 5, borderLeftWidth: 5, borderBottomLeftRadius: 28 }]} />
      <View style={[styles.corner, { bottom: 0, right: 0, borderBottomWidth: 5, borderRightWidth: 5, borderBottomRightRadius: 28 }]} />
      <Animated.View
        style={[
          styles.scanLine,
          { transform: [{ translateY: line.interpolate({ inputRange: [0, 1], outputRange: [22, 226] }) }] },
        ]}
      />
    </View>
  );
}

export default function ScanScreen() {
  // `code` opens a product directly, e.g. from a link.
  // `for=cabinet`: the person came to put a jar on the shelf, not to buy one.
  const { code, for: purpose } = useLocalSearchParams<{ code?: string; for?: string }>();
  const forCabinet = purpose === 'cabinet';
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const { locale } = useAppPreferences();
  const isArabic = locale === 'ar';
  const t = (ar: string, en: string) => (isArabic ? ar : en);
  const row = isArabic ? 'row-reverse' : 'row';
  const align = isArabic ? 'right' : 'left';
  const cart = useCart();
  const { accessToken } = useAuth();
  const cabinet = useCabinetChange();
  const toast = useCartFeedback();
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [slug, setSlug] = useState<string | null>(code ?? null);
  const [foreign, setForeign] = useState(false);
  const [productId, setProductId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const familyQuery = useGetProductFamilyBySlug(slug ?? '', {
    query: { enabled: Boolean(slug), retry: false, staleTime: 60_000 },
  });
  const variants: CatalogProduct[] = familyQuery.data?.family.variants ?? [];
  const product =
    variants.find((variant) => variant.id === productId) ??
    variants.find((variant) => variant.canPurchase) ??
    variants[0];
  const name = product ? t(product.nameAr, product.nameEn) : '';
  const benefits = (isArabic ? product?.benefitsAr : product?.benefitsEn) ?? [];
  const price = product?.professionalPrice ?? product?.retailPrice ?? null;

  const onScanned = ({ data }: { data: string }) => {
    if (slug || foreign) return;
    const found = productFromLabel(data);
    if (Platform.OS !== 'web') {
      void Haptics.notificationAsync(
        found ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning,
      );
    }
    if (found) setSlug(found);
    else setForeign(true);
  };

  const scanAgain = () => {
    setSlug(null);
    setProductId(null);
    setForeign(false);
    if (code) router.setParams({ code: undefined });
  };

  const add = async () => {
    if (!product) return;
    setAdding(true);
    try {
      toast.showCartFeedback(cartAddSuccessMessage(await cart.addProduct(product.id), locale), 'success');
    } catch (error) {
      toast.showCartFeedback(cartActionMessage(error, locale), cartFeedbackKind(error));
    } finally {
      setAdding(false);
    }
  };

  const keep = () => {
    if (!product) return;
    if (!accessToken) {
      router.push({ pathname: '/login', params: { lang: locale } });
      return;
    }
    cabinet.mutate(
      { add: product.id },
      {
        onSuccess: () => {
          if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          if (forCabinet && router.canGoBack()) router.back();
          else router.replace('/cabinet' as never);
        },
        onError: () => toast.showCartFeedback(t('ما قدرنا نضيفه لخزانتك. جرّب مرة ثانية.', 'Could not add it to your cabinet. Please try again.'), 'error'),
      },
    );
  };

  const showResult = Boolean(slug) || foreign;
  const cameraReady = permission?.granted === true;
  const missing = foreign || familyQuery.isError || (Boolean(slug) && familyQuery.isSuccess && !product);

  return (
    <View style={styles.screen}>
      {cameraReady && focused ? (
        <CameraView
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          enableTorch={torch}
          facing="back"
          onBarcodeScanned={showResult ? undefined : onScanned}
          style={StyleSheet.absoluteFill}
        />
      ) : null}

      <View style={[styles.header, { paddingTop: (Platform.OS === 'web' ? 14 : insets.top) + 8, flexDirection: row }]}>
        <Pressable
          accessibilityLabel={t('رجوع', 'Back')}
          accessibilityRole="button"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))}
          style={styles.round}
          testID="scan-back"
        >
          <MaterialCommunityIcons name={isArabic ? 'arrow-right' : 'arrow-left'} size={22} color="#ffefcc" />
        </Pressable>
        <Text style={styles.title}>{t('امسح العبوة', 'Scan a jar')}</Text>
        {cameraReady && Platform.OS !== 'web' ? (
          <Pressable
            accessibilityLabel={t('الضوء', 'Light')}
            accessibilityRole="button"
            accessibilityState={{ selected: torch }}
            onPress={() => setTorch((on) => !on)}
            style={[styles.round, torch && { backgroundColor: colors.primary }]}
            testID="scan-torch"
          >
            <MaterialCommunityIcons name={torch ? 'flashlight' : 'flashlight-off'} size={20} color={torch ? '#3a1a06' : '#ffefcc'} />
          </Pressable>
        ) : (
          <View style={styles.roundSpace} />
        )}
      </View>

      {showResult ? (
        <View style={styles.sheetWrap}>
          <View style={[styles.sheet, { backgroundColor: colors.background, paddingBottom: Math.max(insets.bottom, 18) }]}>
            {missing ? (
              <View style={styles.center} testID="scan-unknown">
                <MaterialCommunityIcons name="qrcode-remove" size={46} color={colors.link} />
                <Text style={[styles.name, { color: colors.foreground }]}>
                  {t('هالكود مو من عبواتنا', 'This is not one of our labels')}
                </Text>
                <Text style={[styles.hint, { color: colors.mutedForeground }]}>
                  {t('امسح الكود المطبوع على ملصق عبوة عسل إسراء.', 'Scan the code printed on an Esraa Honey jar label.')}
                </Text>
              </View>
            ) : !product ? (
              <View style={styles.center}>
                <ActivityIndicator color={colors.primary} size="large" />
              </View>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false} style={{ flexGrow: 0 }} testID="scan-result">
                <View style={{ flexDirection: row, gap: 14, alignItems: 'center' }}>
                  {product.images[0] ? (
                    <Image source={{ uri: product.images[0].imageRef }} style={[styles.photo, { borderColor: colors.primary }]} />
                  ) : null}
                  <View style={{ flex: 1, alignItems: isArabic ? 'flex-end' : 'flex-start' }}>
                    <View style={[styles.known, { backgroundColor: colors.success, flexDirection: row }]}>
                      <MaterialCommunityIcons name="check-decagram" size={13} color={colors.successForeground} />
                      <Text style={[styles.knownText, { color: colors.successForeground }]}>
                        {t('من منتجاتنا', 'One of ours')}
                      </Text>
                    </View>
                    <Text style={[styles.name, { color: colors.foreground, textAlign: align }]}>{name}</Text>
                    {product.offer ? (
                      <Text style={[styles.oldPrice, { color: colors.mutedForeground }]}>
                        {product.offer.originalPrice.toLocaleString('en-US')}
                      </Text>
                    ) : null}
                    <Text style={[styles.price, { color: colors.link }]}>
                      {price ? formatSypAmount(price, locale) : t('السعر غير متاح', 'Price unavailable')}
                    </Text>
                  </View>
                </View>

                {variants.length > 1 ? (
                  <View style={[styles.sizes, { flexDirection: row }]}>
                    {variants.map((variant) => {
                      const selected = variant.id === product.id;
                      return (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityState={{ selected, disabled: !variant.canPurchase }}
                          disabled={!variant.canPurchase}
                          key={variant.id}
                          onPress={() => setProductId(variant.id)}
                          style={[
                            styles.size,
                            {
                              backgroundColor: selected ? colors.primary : colors.card,
                              borderColor: selected ? colors.primary : colors.border,
                              opacity: variant.canPurchase ? 1 : 0.45,
                            },
                          ]}
                        >
                          <Text style={[styles.sizeText, { color: selected ? colors.primaryForeground : colors.foreground }]}>
                            {t(variant.sizeLabelAr ?? '', variant.sizeLabelEn ?? '')}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}

                {product.offer ? (
                  <View style={[styles.offer, { backgroundColor: colors.secondary, flexDirection: row }]}>
                    <Text style={[styles.offerText, { color: colors.secondaryForeground, textAlign: align }]}>
                      {t(`🔥 خصم ${product.offer.percent}% بينتهي بعد`, `🔥 ${product.offer.percent}% off ends in`)}
                    </Text>
                    <Countdown endsAt={product.offer.endsAt} locale={locale} />
                  </View>
                ) : null}

                {benefits.slice(0, 3).map((benefit) => (
                  <View key={benefit.label} style={[styles.benefit, { flexDirection: row }]}>
                    <MaterialCommunityIcons name="hexagon-slice-6" size={14} color={colors.primary} style={{ marginTop: 4 }} />
                    <Text style={[styles.benefitText, { color: colors.mutedForeground, textAlign: align, writingDirection: isArabic ? 'rtl' : 'ltr' }]}>
                      <Text style={{ fontFamily: 'Cairo_700Bold', color: colors.foreground }}>{`${benefit.label}: `}</Text>
                      {benefit.text}
                    </Text>
                  </View>
                ))}

                <Pressable
                  accessibilityRole="button"
                  disabled={cabinet.isPending}
                  onPress={keep}
                  style={[
                    styles.main,
                    { flexDirection: row, borderWidth: 1.5, borderColor: colors.primary, opacity: cabinet.isPending ? 0.5 : 1 },
                    { backgroundColor: forCabinet ? colors.primary : colors.secondary },
                  ]}
                  testID="scan-cabinet"
                >
                  <MaterialCommunityIcons name="cupboard-outline" size={19} color={forCabinet ? colors.primaryForeground : colors.foreground} />
                  <Text style={[styles.mainText, { color: forCabinet ? colors.primaryForeground : colors.foreground }]}>
                    {t('عندي منه، ضيفه لخزانتي', 'I have it: add to my cabinet')}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={!product.canPurchase || adding}
                  onPress={() => void add()}
                  style={[
                    styles.main,
                    { marginTop: 10, flexDirection: row, opacity: !product.canPurchase || adding ? 0.5 : 1 },
                    forCabinet ? { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border } : { backgroundColor: colors.primary },
                  ]}
                  testID="scan-add"
                >
                  <MaterialCommunityIcons name="cart-plus" size={19} color={forCabinet ? colors.foreground : colors.primaryForeground} />
                  <Text style={[styles.mainText, { color: forCabinet ? colors.foreground : colors.primaryForeground }]}>
                    {product.canPurchase ? t('أضف للسلة', 'Add to cart') : t('غير متوفر حاليًا', 'Currently unavailable')}
                  </Text>
                </Pressable>
                <View style={{ flexDirection: row, gap: 10, marginTop: 10 }}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() =>
                      router.push({
                        pathname: '/home',
                        params: { lang: locale, productId: product.id, productSlug: product.slug },
                      })
                    }
                    style={[styles.side, { borderColor: colors.border, backgroundColor: colors.card }]}
                    testID="scan-details"
                  >
                    <Text style={[styles.sideText, { color: colors.foreground }]}>{t('كل التفاصيل', 'Full details')}</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() =>
                      router.push({
                        pathname: '/assistant',
                        params: { q: t(`احكيلي عن ${product.nameAr}`, `Tell me about ${product.nameEn}`) },
                      } as never)
                    }
                    style={[styles.side, { borderColor: colors.border, backgroundColor: colors.card }]}
                    testID="scan-ask"
                  >
                    <Text style={[styles.sideText, { color: colors.foreground }]}>{t('💬 اسأل المساعد', '💬 Ask assistant')}</Text>
                  </Pressable>
                </View>
              </ScrollView>
            )}
            <Pressable accessibilityRole="button" onPress={scanAgain} style={styles.again} testID="scan-again">
              <MaterialCommunityIcons name="qrcode-scan" size={17} color={colors.link} />
              <Text style={[styles.againText, { color: colors.link }]}>{t('امسح عبوة ثانية', 'Scan another jar')}</Text>
            </Pressable>
          </View>
        </View>
      ) : cameraReady ? (
        <View pointerEvents="none" style={styles.guide}>
          <ScanFrame />
          <Text style={styles.guideText}>
            {t('حط كود العبوة جوّا الإطار', 'Hold the jar’s code inside the frame')}
          </Text>
        </View>
      ) : permission ? (
        <View style={styles.guide} testID="scan-permission">
          <View style={styles.permissionIcon}>
            <MaterialCommunityIcons name="camera-outline" size={44} color="#3a1a06" />
          </View>
          <Text style={styles.permissionTitle}>{t('لازمنا الكاميرا', 'We need your camera')}</Text>
          <Text style={styles.guideText}>
            {t('لنقرأ كود العبوة بس. ما منصوّر ولا منحفظ شي.', 'Only to read the jar’s code. Nothing is recorded or saved.')}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => void (permission.canAskAgain ? requestPermission() : Linking.openSettings())}
            style={styles.allow}
            testID="scan-allow"
          >
            <Text style={styles.allowText}>
              {permission.canAskAgain ? t('اسمح بالكاميرا', 'Allow camera') : t('افتح إعدادات الجوال', 'Open phone settings')}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.replace({ pathname: '/search', params: { lang: locale } })}
            style={styles.again}
            testID="scan-search"
          >
            <Text style={[styles.againText, { color: '#ffd361' }]}>{t('أو ابحث بالاسم', 'Or search by name')}</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.guide}>
          <ActivityIndicator color="#f9b021" size="large" />
        </View>
      )}
      <CartActionToast feedback={toast.feedback} locale={locale} onDismiss={toast.clearCartFeedback} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#22100a' },
  header: { alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, zIndex: 2 },
  round: { width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(58,26,6,0.75)', alignItems: 'center', justifyContent: 'center' },
  roundSpace: { width: 42 },
  title: { fontFamily: 'ElMessiri_700Bold', fontSize: 19, lineHeight: 30, color: '#ffd361' },
  guide: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, paddingHorizontal: 30, paddingBottom: 60 },
  guideText: { fontFamily: 'Cairo_600SemiBold', fontSize: 14, lineHeight: 24, color: '#ffefcc', textAlign: 'center' },
  frame: { width: 250, height: 250 },
  corner: { position: 'absolute', width: 54, height: 54, borderColor: '#f9b021' },
  scanLine: { position: 'absolute', left: 22, right: 22, height: 3, borderRadius: 2, backgroundColor: '#ffd361' },
  permissionIcon: { width: 92, height: 92, borderRadius: 46, backgroundColor: '#f9b021', alignItems: 'center', justifyContent: 'center' },
  permissionTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 22, lineHeight: 34, color: '#ffd361' },
  allow: { backgroundColor: '#f9b021', borderRadius: 18, paddingHorizontal: 34, paddingVertical: 11 },
  allowText: { fontFamily: 'Cairo_700Bold', fontSize: 15, lineHeight: 25, color: '#3a1a06' },
  sheetWrap: { flex: 1, justifyContent: 'flex-end', paddingTop: 24 },
  sheet: { borderTopLeftRadius: 30, borderTopRightRadius: 30, padding: 18, maxHeight: '100%' },
  center: { alignItems: 'center', paddingVertical: 30, gap: 8 },
  hint: { fontFamily: 'Cairo_400Regular', fontSize: 13, lineHeight: 22, textAlign: 'center' },
  photo: { width: 104, height: 104, borderRadius: 24, borderWidth: 2 },
  known: { alignItems: 'center', gap: 4, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 2 },
  knownText: { fontFamily: 'Cairo_600SemiBold', fontSize: 10, lineHeight: 16 },
  name: { fontFamily: 'ElMessiri_700Bold', fontSize: 21, lineHeight: 33 },
  oldPrice: { fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 18, textDecorationLine: 'line-through' },
  price: { fontFamily: 'Cairo_700Bold', fontSize: 17, lineHeight: 28 },
  sizes: { flexWrap: 'wrap', gap: 8, marginTop: 14 },
  size: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 13, paddingVertical: 5 },
  sizeText: { fontFamily: 'Cairo_600SemiBold', fontSize: 12, lineHeight: 20 },
  offer: { alignItems: 'center', gap: 10, borderRadius: 18, padding: 10, marginTop: 14 },
  offerText: { flex: 1, fontFamily: 'Cairo_700Bold', fontSize: 12, lineHeight: 20 },
  benefit: { gap: 8, marginTop: 10 },
  benefitText: { flex: 1, fontFamily: 'Cairo_400Regular', fontSize: 13, lineHeight: 22 },
  main: { minHeight: 50, borderRadius: 18, alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 18 },
  mainText: { fontFamily: 'Cairo_700Bold', fontSize: 15, lineHeight: 25 },
  side: { flex: 1, minHeight: 44, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  sideText: { fontFamily: 'Cairo_600SemiBold', fontSize: 13, lineHeight: 21 },
  again: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, minHeight: 42, marginTop: 8 },
  againText: { fontFamily: 'Cairo_700Bold', fontSize: 13, lineHeight: 21 },
});
