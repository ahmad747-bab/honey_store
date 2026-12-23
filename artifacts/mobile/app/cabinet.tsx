import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Animated, Image, Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CartActionToast, useCartFeedback } from '@/components/CartActionToast';
import { HoneyJar } from '@/components/cabinet/HoneyJar';
import { PressableScale } from '@/components/motion/PressableScale';
import { Reveal } from '@/components/motion/Reveal';
import { PerkButton, PerkMessage, PerkScreen, usePerkText } from '@/components/PerkScreen';
import { useColors } from '@/hooks/useColors';
import { cartActionMessage, cartAddSuccessMessage, cartFeedbackKind } from '@/lib/cart-errors';
import { daysText, spoonsText } from '@/lib/days';
import { useLoop } from '@/lib/motion';
import { useCabinet, useCabinetChange, type Jar } from '@/lib/perks';
import { useAuth } from '@/providers/AuthProvider';
import { useCart } from '@/providers/CartProvider';

const PER_SHELF = 3;

function leftText(jar: Jar, locale: 'ar' | 'en') {
  if (jar.daysLeft > 0) return daysText(jar.daysLeft, locale);
  return locale === 'ar' ? 'خلص تقريبًا' : 'Almost empty';
}

/** A jar standing on the shelf: honey level, name and how long it will last. */
function ShelfJar({ jar, width, onPress }: { jar: Jar; width: number; onPress: () => void }) {
  const { t, locale } = usePerkText();
  const pulse = useLoop(800, { yoyo: true, pause: 300 });
  return (
    <PressableScale
      accessibilityLabel={`${t(jar.product?.nameAr ?? '', jar.product?.nameEn ?? '')} · ${leftText(jar, locale)}`}
      accessibilityRole="button"
      onPress={onPress}
      style={{ width, alignItems: 'center' }}
      testID={`jar-${jar.id}`}
    >
      <HoneyJar image={jar.product?.imageRef} onWood percent={jar.percentLeft} width={width - 22} />
      <Animated.View
        style={[
          styles.days,
          jar.isLow
            ? { backgroundColor: '#b91c1c', transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.1] }) }] }
            : null,
        ]}
      >
        <Text style={[styles.daysText, jar.isLow ? { color: '#ffffff' } : null]}>{leftText(jar, locale)}</Text>
      </Animated.View>
    </PressableScale>
  );
}

function Shelves({ jars, onOpen, onAdd }: { jars: Jar[]; onOpen: (jar: Jar) => void; onAdd: () => void }) {
  const { t, row } = usePerkText();
  const { width } = useWindowDimensions();
  const slot = (Math.min(width, 520) - 36 - 36) / PER_SHELF;
  // One free place is always there for the next jar, and an old cabinet has at least two shelves.
  const shelves = Math.max(2, Math.ceil((jars.length + 1) / PER_SHELF));
  return (
    <LinearGradient colors={['#6b3412', '#4a210a', '#381706']} style={styles.cabinet}>
      {Array.from({ length: shelves }, (_, shelf) => {
        const onShelf = jars.slice(shelf * PER_SHELF, (shelf + 1) * PER_SHELF);
        const free = shelf === Math.floor(jars.length / PER_SHELF);
        return (
          <Reveal index={shelf} key={shelf}>
            <View style={[styles.shelf, { flexDirection: row, minHeight: slot * 1.42 }]}>
              {onShelf.map((jar) => (
                <ShelfJar jar={jar} key={jar.id} onPress={() => onOpen(jar)} width={slot} />
              ))}
              {free ? (
                <PressableScale
                  accessibilityLabel={t('أضف مرطبان', 'Add a jar')}
                  accessibilityRole="button"
                  onPress={onAdd}
                  style={{ width: slot, alignItems: 'center' }}
                  testID="cabinet-add"
                >
                  <View style={[styles.emptyJar, { width: slot - 26, height: (slot - 26) * 1.2 }]}>
                    <MaterialCommunityIcons color="#ffd361" name="qrcode-scan" size={26} />
                    <Text style={styles.emptyText}>{t('ضيف مرطبان', 'Add a jar')}</Text>
                  </View>
                  <View style={{ height: 30 }} />
                </PressableScale>
              ) : null}
            </View>
            <LinearGradient colors={['#d98f3a', '#a35f1c', '#6e350f']} style={styles.plank} />
          </Reveal>
        );
      })}
    </LinearGradient>
  );
}

/** What the cabinet looks like, for someone who has not signed in yet. */
function SampleShelf() {
  const { width } = useWindowDimensions();
  const jar = (Math.min(width, 520) - 72) / PER_SHELF - 22;
  return (
    <LinearGradient colors={['#6b3412', '#4a210a', '#381706']} style={styles.cabinet}>
      <View>
        <View style={styles.sample}>
          {[100, 55, 15].map((percent) => (
            <HoneyJar key={percent} onWood percent={percent} width={jar} />
          ))}
        </View>
        <LinearGradient colors={['#d98f3a', '#a35f1c', '#6e350f']} style={styles.plank} />
      </View>
    </LinearGradient>
  );
}

function Stepper({ value, onChange, disabled }: { value: number; onChange: (value: number) => void; disabled: boolean }) {
  const colors = useColors();
  const { t, locale, row } = usePerkText();
  const button = (icon: 'minus' | 'plus', next: number) => (
    <PressableScale
      accessibilityLabel={icon === 'plus' ? t('زيد ملعقة', 'One more spoon') : t('نقّص ملعقة', 'One spoon less')}
      accessibilityRole="button"
      disabled={disabled || next < 1 || next > 12}
      onPress={() => onChange(next)}
      style={[styles.step, { backgroundColor: colors.secondary, opacity: next < 1 || next > 12 ? 0.4 : 1 }]}
      testID={`jar-spoons-${icon}`}
    >
      <MaterialCommunityIcons color={colors.foreground} name={icon} size={20} />
    </PressableScale>
  );
  return (
    <View style={[styles.stepper, { flexDirection: row, backgroundColor: colors.card, borderColor: colors.border }]}>
      {button('minus', value - 1)}
      <View style={{ flex: 1, alignItems: 'center' }}>
        <Text style={[styles.stepValue, { color: colors.foreground }]}>{spoonsText(value, locale)}</Text>
        <Text style={[styles.stepHint, { color: colors.mutedForeground }]}>{t('كم ملعقة بتاكلوا بالبيت؟', 'How much does your home eat?')}</Text>
      </View>
      {button('plus', value + 1)}
    </View>
  );
}

export default function CabinetScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t, locale, row, align, edge, writing } = usePerkText();
  const { accessToken } = useAuth();
  const cabinet = useCabinet();
  const change = useCabinetChange();
  const cart = useCart();
  const toast = useCartFeedback();
  const [openId, setOpenId] = useState<string | null>(null);
  const [ordering, setOrdering] = useState(false);
  const data = cabinet.data;
  const jar = [...(data?.jars ?? []), ...(data?.finished ?? [])].find((item) => item.id === openId) ?? null;
  const scan = () => router.push({ pathname: '/scan', params: { for: 'cabinet' } } as never);
  const failed = () => toast.showCartFeedback(t('ما زبطت. جرّب مرة ثانية.', 'That did not work. Please try again.'), 'error');

  const order = async (productId: string) => {
    setOrdering(true);
    try {
      toast.showCartFeedback(cartAddSuccessMessage(await cart.addProduct(productId), locale), 'success');
      setOpenId(null);
    } catch (error) {
      toast.showCartFeedback(cartActionMessage(error, locale), cartFeedbackKind(error));
    } finally {
      setOrdering(false);
    }
  };

  let content;
  if (!accessToken) {
    content = (
      <>
        <SampleShelf />
        <PerkMessage body={t('صُفّ مرطباناتك على الرف، ونحن منخبرك قبل ما يخلص العسل.', 'Line up your jars and we will tell you before the honey runs out.')} icon="cupboard-outline" testID="cabinet-guest" title={t('خزانة العسل تبعك', 'Your honey cabinet')}>
          <PerkButton icon="login" label={t('تسجيل الدخول', 'Sign in')} onPress={() => router.push({ pathname: '/login', params: { lang: locale } })} testID="cabinet-login" />
        </PerkMessage>
      </>
    );
  } else if (cabinet.isPending) {
    content = <ActivityIndicator color={colors.primary} size="large" style={{ marginTop: 120 }} />;
  } else if (!data) {
    content = (
      <PerkMessage body={t('تأكد من الإنترنت وجرّب مرة ثانية.', 'Check your connection and try again.')} icon="wifi-off" testID="cabinet-error" title={t('ما قدرنا نفتح الخزانة', 'We could not open the cabinet')}>
        <PerkButton busy={cabinet.isRefetching} icon="refresh" label={t('جرّب مرة ثانية', 'Try again')} onPress={() => void cabinet.refetch()} testID="cabinet-retry" />
      </PerkMessage>
    );
  } else {
    content = (
      <>
        <Text style={[styles.intro, { color: colors.mutedForeground, textAlign: align, writingDirection: writing }]}>
          {data.jars.length > 0
            ? t('اضغط على أي مرطبان لتعدّل ملاعقك أو تطلب غيره.', 'Tap a jar to set your spoons or order another.')
            : t('امسح الكود اللي على المرطبان، ومنعدّلك كم يوم بيكفّيك.', 'Scan the code on a jar and we will count how many days it lasts.')}
        </Text>
        <Shelves jars={data.jars} onAdd={scan} onOpen={(item) => setOpenId(item.id)} />

        {data.suggestions.length > 0 ? (
          <Reveal index={2} style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.cardTitle, { color: colors.foreground, textAlign: align }]}>{t('وصلتك من طلباتك', 'From your orders')}</Text>
            {data.suggestions.map((product) => (
              <View key={product.id} style={[styles.line, { flexDirection: row }]}>
                {product.imageRef ? <Image source={{ uri: product.imageRef }} style={styles.thumb} /> : null}
                <View style={{ flex: 1, alignItems: edge }}>
                  <Text numberOfLines={1} style={[styles.lineTitle, { color: colors.foreground }]}>{t(product.nameAr, product.nameEn)}</Text>
                  <Text style={[styles.lineHint, { color: colors.mutedForeground }]}>{t(product.sizeLabelAr, product.sizeLabelEn)}</Text>
                </View>
                <PressableScale
                  accessibilityRole="button"
                  disabled={change.isPending}
                  onPress={() => change.mutate({ add: product.id }, { onError: failed })}
                  style={[styles.add, { backgroundColor: colors.primary, opacity: change.isPending ? 0.5 : 1 }]}
                  testID={`cabinet-suggest-${product.slug}`}
                >
                  <Text style={styles.addText}>{t('عالرف', 'Add')}</Text>
                </PressableScale>
              </View>
            ))}
          </Reveal>
        ) : null}

        {data.finished.length > 0 ? (
          <Reveal index={3} style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.cardTitle, { color: colors.foreground, textAlign: align }]}>{t('خلصوا', 'Finished')}</Text>
            {data.finished.map((item) => (
              <Pressable accessibilityRole="button" key={item.id} onPress={() => setOpenId(item.id)} style={[styles.line, { flexDirection: row }]}>
                {item.product?.imageRef ? <Image source={{ uri: item.product.imageRef }} style={[styles.thumb, { opacity: 0.6 }]} /> : null}
                <Text numberOfLines={1} style={[styles.lineTitle, { flex: 1, textAlign: align, color: colors.mutedForeground }]}>{t(item.product?.nameAr ?? '', item.product?.nameEn ?? '')}</Text>
                <MaterialCommunityIcons color={colors.mutedForeground} name={t('chevron-left', 'chevron-right') as 'chevron-left'} size={20} />
              </Pressable>
            ))}
          </Reveal>
        ) : null}
      </>
    );
  }

  return (
    <PerkScreen
      onRefresh={accessToken ? () => void cabinet.refetch() : undefined}
      overlay={
        <>
          <Modal animationType="slide" onRequestClose={() => setOpenId(null)} statusBarTranslucent transparent visible={jar !== null}>
            <Pressable accessibilityLabel={t('إغلاق', 'Close')} onPress={() => setOpenId(null)} style={styles.scrim} testID="jar-close" />
            {jar ? (
              <View style={[styles.sheet, { backgroundColor: colors.background, paddingBottom: Math.max(insets.bottom, 18) + 6 }]} testID="jar-sheet">
                <View style={[styles.handle, { backgroundColor: colors.border }]} />
                <View style={[styles.sheetTop, { flexDirection: row }]}>
                  <HoneyJar image={jar.product?.imageRef} percent={jar.percentLeft} width={104} />
                  <View style={{ flex: 1, alignItems: edge, gap: 2 }}>
                    <Text style={[styles.sheetName, { color: colors.foreground, textAlign: align }]}>{t(jar.product?.nameAr ?? '', jar.product?.nameEn ?? '')}</Text>
                    <Text style={[styles.lineHint, { color: colors.mutedForeground }]}>{t(jar.product?.sizeLabelAr ?? '', jar.product?.sizeLabelEn ?? '')}</Text>
                    <Text style={[styles.sheetDays, { color: jar.isLow ? colors.destructive : colors.link, writingDirection: writing, textAlign: align }]} testID="jar-left">
                      {jar.finishedAt
                        ? t('خلص 🍯', 'Finished 🍯')
                        : jar.daysLeft > 0
                          ? t(`بيكفّيك ${daysText(jar.daysLeft, 'ar')} تقريبًا`, `Lasts about ${daysText(jar.daysLeft, 'en')}`)
                          : t('خلص تقريبًا', 'Almost empty')}
                    </Text>
                  </View>
                </View>
                {!jar.finishedAt ? (
                  <Stepper disabled={change.isPending} onChange={(spoonsPerDay) => change.mutate({ id: jar.id, spoonsPerDay }, { onError: failed })} value={jar.spoonsPerDay} />
                ) : null}
                <PerkButton
                  busy={ordering}
                  disabled={!jar.product?.available}
                  icon="cart-plus"
                  label={jar.product?.available ? t('اطلب غيره', 'Order another') : t('غير متوفر حاليًا', 'Currently unavailable')}
                  onPress={() => jar.product && void order(jar.product.id)}
                  testID="jar-order"
                />
                <View style={{ flexDirection: row, gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <PerkButton
                      disabled={change.isPending}
                      label={jar.finishedAt ? t('لسا فيه عسل', 'Not finished yet') : t('خلص المرطبان', 'It is finished')}
                      onPress={() => change.mutate({ id: jar.id, finished: !jar.finishedAt }, { onSuccess: () => setOpenId(null), onError: failed })}
                      quiet
                      testID="jar-finish"
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <PerkButton
                      disabled={change.isPending}
                      label={t('شيله من الخزانة', 'Remove')}
                      onPress={() => change.mutate({ remove: jar.id }, { onSuccess: () => setOpenId(null), onError: failed })}
                      quiet
                      testID="jar-remove"
                    />
                  </View>
                </View>
              </View>
            ) : null}
          </Modal>
          <CartActionToast feedback={toast.feedback} locale={locale} onDismiss={toast.clearCartFeedback} />
        </>
      }
      refreshing={cabinet.isRefetching}
      testID="cabinet"
      title={t('خزانتي', 'My cabinet')}
    >
      {content}
    </PerkScreen>
  );
}

const styles = StyleSheet.create({
  intro: { fontFamily: 'Cairo_500Medium', fontSize: 13, lineHeight: 23 },
  cabinet: { borderRadius: 26, borderWidth: 5, borderColor: '#8a4d1a', paddingHorizontal: 13, paddingTop: 16, paddingBottom: 14, gap: 16 },
  shelf: { alignItems: 'flex-end' },
  sample: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: -4 },
  plank: { height: 13, borderRadius: 5, marginHorizontal: -8, marginTop: 6 },
  days: { marginTop: -13, borderRadius: 999, backgroundColor: '#ffefcc', paddingHorizontal: 10, paddingVertical: 2 },
  daysText: { fontFamily: 'Cairo_700Bold', fontSize: 11, lineHeight: 19, color: '#5a2a0a' },
  emptyJar: { borderRadius: 22, borderWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(255,211,97,0.6)', backgroundColor: 'rgba(255,239,204,0.07)', alignItems: 'center', justifyContent: 'center', gap: 4 },
  emptyText: { fontFamily: 'Cairo_600SemiBold', fontSize: 10, lineHeight: 17, color: '#ffefcc' },
  card: { borderRadius: 24, borderWidth: StyleSheet.hairlineWidth, padding: 16, gap: 12 },
  cardTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 16, lineHeight: 26 },
  line: { alignItems: 'center', gap: 12 },
  thumb: { width: 46, height: 46, borderRadius: 14 },
  lineTitle: { fontFamily: 'Cairo_700Bold', fontSize: 13, lineHeight: 22 },
  lineHint: { fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 19 },
  add: { borderRadius: 999, paddingHorizontal: 16, paddingVertical: 6 },
  addText: { fontFamily: 'Cairo_700Bold', fontSize: 12, lineHeight: 20, color: '#3a1a06' },
  scrim: { flex: 1, backgroundColor: 'rgba(24,10,4,0.55)' },
  sheet: { width: '100%', maxWidth: 560, alignSelf: 'center', borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingHorizontal: 18, paddingTop: 10, gap: 14 },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3 },
  sheetTop: { alignItems: 'center', gap: 18, paddingVertical: 4 },
  sheetName: { fontFamily: 'ElMessiri_700Bold', fontSize: 21, lineHeight: 34 },
  sheetDays: { fontFamily: 'Cairo_700Bold', fontSize: 15, lineHeight: 26 },
  stepper: { alignItems: 'center', borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, padding: 9, gap: 8 },
  step: { width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  stepValue: { fontFamily: 'Cairo_700Bold', fontSize: 15, lineHeight: 25 },
  stepHint: { fontFamily: 'Cairo_400Regular', fontSize: 11, lineHeight: 18 },
});
