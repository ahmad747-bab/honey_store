import { MaterialCommunityIcons } from '@expo/vector-icons';
import { formatSypAmount, type CatalogProduct } from '@workspace/api-client-react';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Animated, Image, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, Path, RadialGradient, Stop } from 'react-native-svg';
import { CartActionToast, useCartFeedback } from '@/components/CartActionToast';
import { Countdown, useTimeLeft } from '@/components/Countdown';
import { Confetti } from '@/components/motion/Confetti';
import { Reveal } from '@/components/motion/Reveal';
import { PerkButton, PerkMessage, PerkScreen, usePerkText } from '@/components/PerkScreen';
import { PushCard } from '@/components/PushCard';
import { RoyalSeal } from '@/components/royal/RoyalSeal';
import { cartActionMessage, cartAddSuccessMessage, cartFeedbackKind } from '@/lib/cart-errors';
import { useLoop } from '@/lib/motion';
import { useRevealRoyalOffer, useRoyalOffer } from '@/lib/perks';
import { useCart } from '@/providers/CartProvider';

const RAYS = 320;

/** Light turning slowly behind the revealed product. */
function Rays() {
  const turn = useLoop(26000, { linear: true });
  const center = RAYS / 2;
  const beams = Array.from({ length: 12 }, (_, i) => {
    const [a, b] = [(Math.PI * 2 * i) / 12, (Math.PI * 2 * (i + 0.45)) / 12];
    return `M${center} ${center}L${center + center * Math.cos(a)} ${center + center * Math.sin(a)}L${center + center * Math.cos(b)} ${center + center * Math.sin(b)}Z`;
  }).join('');
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.rays, { transform: [{ rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }]}
    >
      <Svg height={RAYS} width={RAYS}>
        <Defs>
          <RadialGradient cx={center} cy={center} gradientUnits="userSpaceOnUse" id="royal-rays" r={center}>
            <Stop offset="0.5" stopColor="#ffd361" stopOpacity={0.42} />
            <Stop offset="1" stopColor="#f9b021" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Path d={beams} fill="url(#royal-rays)" />
      </Svg>
    </Animated.View>
  );
}

function RevealedOffer({ product, celebrate }: { product: CatalogProduct; celebrate: boolean }) {
  const { t, isArabic, locale, row, writing } = usePerkText();
  const cart = useCart();
  const toast = useCartFeedback();
  const [adding, setAdding] = useState(false);
  const { offer } = product;
  const price = product.professionalPrice ?? product.retailPrice ?? null;

  const add = async () => {
    setAdding(true);
    try {
      toast.showCartFeedback(cartAddSuccessMessage(await cart.addProduct(product.id), locale), 'success');
    } catch (error) {
      toast.showCartFeedback(cartActionMessage(error, locale), cartFeedbackKind(error));
    } finally {
      setAdding(false);
    }
  };

  return (
    <View style={styles.revealed} testID="royal-revealed">
      <Reveal style={styles.photoStage}>
        <Rays />
        {product.images[0] ? <Image source={{ uri: product.images[0].imageRef }} style={styles.photo} /> : null}
        {offer ? (
          <View style={[styles.percent, isArabic ? { left: 48 } : { right: 48 }]}>
            <Text style={styles.percentText}>{`−${offer.percent}%`}</Text>
          </View>
        ) : null}
        {celebrate ? <Confetti /> : null}
      </Reveal>
      <Reveal index={2} style={styles.panel}>
        <View style={[styles.badge, { flexDirection: row }]}>
          <MaterialCommunityIcons color="#3a1a06" name="crown" size={16} />
          <Text style={styles.badgeText}>{(isArabic ? offer?.titleAr : offer?.titleEn) || t('العرض الملكي', 'The royal offer')}</Text>
        </View>
        <Text style={[styles.name, { writingDirection: writing }]}>{t(product.nameAr, product.nameEn)}</Text>
        <Text style={styles.size}>{t(product.sizeLabelAr ?? '', product.sizeLabelEn ?? '')}</Text>
        <View style={[styles.prices, { flexDirection: row }]}>
          <Text style={styles.price}>{price ? formatSypAmount(price, locale) : ''}</Text>
          {offer ? <Text style={styles.oldPrice}>{offer.originalPrice.toLocaleString('en-US')}</Text> : null}
        </View>
        {offer?.endsAt ? (
          <View style={{ alignItems: 'center', gap: 6 }}>
            <Text style={styles.ends}>{t('السعر إلك لحد ما يخلص الوقت', 'The price is yours until time runs out')}</Text>
            <Countdown endsAt={offer.endsAt} locale={locale} />
          </View>
        ) : null}
        <View style={styles.actions}>
          <PerkButton busy={adding} disabled={!product.canPurchase} icon="cart-plus" label={t('أضفه للسلة', 'Add to cart')} onPress={() => void add()} testID="royal-add" />
          <PerkButton
            label={t('كل الأحجام والتفاصيل', 'All sizes and details')}
            onDark
            onPress={() => router.push({ pathname: '/home', params: { lang: locale, productId: product.id, productSlug: product.slug } })}
            quiet
            testID="royal-details"
          />
        </View>
      </Reveal>
      <CartActionToast feedback={toast.feedback} locale={locale} onDismiss={toast.clearCartFeedback} />
    </View>
  );
}

export default function RoyalScreen() {
  const { t, locale } = usePerkText();
  const offer = useRoyalOffer();
  const reveal = useRevealRoyalOffer();
  const [burst, setBurst] = useState(false);
  // The product waits until the pieces have flown apart.
  const [shown, setShown] = useState(false);
  const left = useTimeLeft(offer.data?.endsAt);
  const { available = false, revealed = false, product = null } = offer.data ?? {};
  const running = available && left !== null;

  useEffect(() => {
    if (!burst) return;
    const timer = setTimeout(() => setShown(true), 620);
    return () => clearTimeout(timer);
  }, [burst]);

  const onBreak = () => {
    if (burst) return;
    setBurst(true);
    reveal.mutate(undefined, {
      onError: () => {
        setBurst(false);
        setShown(false);
        void offer.refetch();
      },
    });
  };

  let content;
  if (offer.isPending) {
    content = (
      <View style={styles.center}>
        <ActivityIndicator color="#f9b021" size="large" />
      </View>
    );
  } else if (offer.isError) {
    content = (
      <PerkMessage body={t('تأكد من الإنترنت وجرّب مرة ثانية.', 'Check your connection and try again.')} icon="wifi-off" onDark testID="royal-error" title={t('ما قدرنا نوصل للخلية', 'We could not reach the hive')}>
        <PerkButton busy={offer.isRefetching} icon="refresh" label={t('جرّب مرة ثانية', 'Try again')} onPress={() => void offer.refetch()} testID="royal-retry" />
      </PerkMessage>
    );
  } else if (!running) {
    content = (
      <View style={{ gap: 14 }}>
        <PerkMessage
          body={t('العرض الملكي بيطلع فجأة وبيخلص بعد كم ساعة. بس ينزل واحد جديد بتلاقيه هون.', 'The royal offer appears by surprise and lasts a few hours. A new one will be waiting here.')}
          icon="crown-outline"
          onDark
          testID="royal-none"
          title={t('ما في عرض مخبّى هلأ', 'No offer is hiding right now')}
        >
          <PerkButton icon="fire" label={t('شوف عروض اليوم', 'See today’s offers')} onPress={() => router.replace('/home')} onDark quiet testID="royal-offers" />
        </PerkMessage>
        <PushCard onDark reason={t('خبّرني أول ما ينزل عرض ملكي', 'Tell me when a royal offer appears')} />
      </View>
    );
  } else if (revealed && product && (!burst || shown)) {
    content = <RevealedOffer celebrate={burst} product={product} />;
  } else {
    content = (
      <>
        <View style={{ alignItems: 'center', gap: 6 }}>
          <Text style={styles.ends}>{t('بيختفي بعد', 'Disappears in')}</Text>
          <Countdown endsAt={offer.data?.endsAt} locale={locale} />
        </View>
        <RoyalSeal broken={burst} onBreak={onBreak} />
        {reveal.isError ? <Text style={styles.error}>{t('ما زبطت هالمرة. جرّب كمان مرة.', 'That did not work. Please try again.')}</Text> : null}
      </>
    );
  }

  return (
    <PerkScreen
      background={<LinearGradient colors={['#5a2a0a', '#2b1405', '#120602']} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFill} />}
      onDark
      testID="royal"
      title={t('العرض الملكي', 'The royal offer')}
    >
      {content}
    </PerkScreen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 320 },
  error: { fontFamily: 'Cairo_600SemiBold', fontSize: 13, lineHeight: 22, color: '#ffb59f', textAlign: 'center' },
  ends: { fontFamily: 'Cairo_600SemiBold', fontSize: 13, lineHeight: 22, color: '#e8cfa3', textAlign: 'center' },
  revealed: { flex: 1, justifyContent: 'center', gap: 10 },
  photoStage: { height: 260, alignItems: 'center', justifyContent: 'center' },
  rays: { position: 'absolute', width: RAYS, height: RAYS, alignSelf: 'center' },
  photo: { width: 188, height: 188, borderRadius: 94, borderWidth: 5, borderColor: '#ffd361', backgroundColor: '#fff8ec' },
  percent: { position: 'absolute', top: 22, backgroundColor: '#b91c1c', borderRadius: 999, borderWidth: 3, borderColor: '#ffefcc', paddingHorizontal: 13, paddingVertical: 4, transform: [{ rotate: '-10deg' }] },
  percentText: { fontFamily: 'Cairo_700Bold', fontSize: 21, lineHeight: 32, color: '#ffffff' },
  panel: { alignItems: 'center', gap: 6, borderRadius: 30, borderWidth: 1, borderColor: 'rgba(255,211,97,0.3)', backgroundColor: 'rgba(58,26,6,0.72)', padding: 20 },
  badge: { alignItems: 'center', gap: 6, borderRadius: 999, backgroundColor: '#ffd361', paddingHorizontal: 13, paddingVertical: 3 },
  badgeText: { fontFamily: 'Cairo_700Bold', fontSize: 12, lineHeight: 20, color: '#3a1a06' },
  name: { fontFamily: 'ElMessiri_700Bold', fontSize: 24, lineHeight: 38, color: '#ffefcc', textAlign: 'center' },
  size: { fontFamily: 'Cairo_500Medium', fontSize: 13, lineHeight: 20, color: '#e8cfa3' },
  prices: { alignItems: 'baseline', gap: 10 },
  price: { fontFamily: 'Cairo_700Bold', fontSize: 23, lineHeight: 38, color: '#ffd361' },
  oldPrice: { fontFamily: 'Cairo_500Medium', fontSize: 15, lineHeight: 24, color: '#c9a877', textDecorationLine: 'line-through' },
  actions: { alignSelf: 'stretch', gap: 10, marginTop: 12 },
});
