import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useListProducts, type CatalogProduct } from '@workspace/api-client-react';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import type { ComponentProps } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { CartActionToast, useCartFeedback } from '@/components/CartActionToast';
import { Countdown } from '@/components/Countdown';
import { RoyalTeaser } from '@/components/home/HomePerks';
import { Reveal } from '@/components/motion/Reveal';
import { OfferCard } from '@/components/OfferCard';
import { PerkButton, PerkMessage, PerkScreen, usePerkText } from '@/components/PerkScreen';
import { useColors } from '@/hooks/useColors';
import { cartActionMessage, cartAddSuccessMessage, cartFeedbackKind } from '@/lib/cart-errors';
import { offerSections } from '@/lib/offer-sections';
import { useRoyalOffer } from '@/lib/perks';
import { useCart } from '@/providers/CartProvider';

/** Every running offer, in the same sections as the store's offers page. */
export default function OffersScreen() {
  const colors = useColors();
  const { t, locale, row, edge, align, writing } = usePerkText();
  const cart = useCart();
  const toast = useCartFeedback();
  const royal = useRoyalOffer().data;
  const query = useListProducts({ featuredOnly: true, availability: 'available', limit: 50 }, { query: { staleTime: 30_000, retry: 1 } });
  const listed = query.data?.items ?? [];
  // The royal offer has its own place, even after it is revealed.
  const { season, ending, ongoing } = offerSections(listed.filter((product) => product.id !== royal?.product?.id));
  const text = { textAlign: align, writingDirection: writing };

  const add = async (product: CatalogProduct) => {
    try {
      toast.showCartFeedback(cartAddSuccessMessage(await cart.addProduct(product.id), locale), 'success');
    } catch (error) {
      toast.showCartFeedback(cartActionMessage(error, locale), cartFeedbackKind(error));
    }
  };
  const cards = (products: CatalogProduct[], showEnd: boolean) =>
    products.map((product, i) => (
      <Reveal index={Math.min(i + 1, 6)} key={product.id}>
        <OfferCard
          onAdd={() => void add(product)}
          onOpen={() => router.push({ pathname: '/home', params: { lang: locale, productId: product.id, productSlug: product.slug } })}
          pending={cart.pendingProductIds.includes(product.id)}
          product={product}
          showEnd={showEnd}
        />
      </Reveal>
    ));
  const section = (id: string, icon: ComponentProps<typeof MaterialCommunityIcons>['name'], title: string, note: string, products: CatalogProduct[]) =>
    products.length === 0 ? null : (
      <View style={styles.list} testID={`offers-${id}`}>
        <View style={[styles.heading, { flexDirection: row }]}>
          <View style={[styles.headingIcon, { backgroundColor: colors.secondary }]}>
            <MaterialCommunityIcons color={colors.link} name={icon} size={22} />
          </View>
          <View style={{ flex: 1, alignItems: edge }}>
            <Text accessibilityRole="header" style={[styles.headingTitle, text, { color: colors.foreground }]}>{title}</Text>
            <Text style={[styles.headingNote, text, { color: colors.mutedForeground }]}>{note}</Text>
          </View>
        </View>
        {cards(products, true)}
      </View>
    );

  let content;
  if (query.isPending) {
    content = <ActivityIndicator color={colors.primary} size="large" style={{ marginTop: 120 }} />;
  } else if (!query.data) {
    content = (
      <PerkMessage body={t('تأكد من الإنترنت وجرّب مرة ثانية.', 'Check your connection and try again.')} icon="wifi-off" testID="offers-error" title={t('ما قدرنا نفتح العروض', 'We could not open the offers')}>
        <PerkButton busy={query.isRefetching} icon="refresh" label={t('جرّب مرة ثانية', 'Try again')} onPress={() => void query.refetch()} testID="offers-retry" />
      </PerkMessage>
    );
  } else if (season.length === 0) {
    const trade = listed.some((product) => product.professionalPrice != null);
    content = (
      <PerkMessage
        body={trade
          ? t('أسعارك التجارية مطبّقة على كل المنتجات، وإذا نزل عرض أوفر منها بيتطبّق لحاله.', 'Your trade prices apply to every product. If an offer beats them, it applies by itself.')
          : t('ما في عروض هلأ. فعّل الإشعارات ومنخبرك أول ما ينزل عرض.', 'No offers right now. Turn on notifications and we will tell you first.')}
        icon={trade ? 'storefront-outline' : 'fire'}
        testID="offers-empty"
        title={trade ? t('سعرك التجاري هو الأفضل', 'Your trade price is the best') : t('العروض عم تتحضّر', 'New offers are on the way')}
      >
        <PerkButton icon="shopping-outline" label={t('تصفّح المنتجات', 'Browse products')} onPress={() => router.push({ pathname: '/categories', params: { lang: locale } } as never)} testID="offers-browse" />
      </PerkMessage>
    );
  } else {
    const lead = season[0].offer;
    const upTo = new Set(season.map((product) => product.offer?.percent)).size > 1;
    const ends = season.map((product) => product.offer?.endsAt).filter((date): date is string => Boolean(date)).sort()[0];
    content = (
      <>
        <Reveal>
          <LinearGradient colors={['#6e350f', '#2b1405']} end={{ x: 1, y: 1 }} start={{ x: 0, y: 0 }} style={styles.season} testID="offers-season">
            <View style={[styles.seasonTop, { flexDirection: row }]}>
              <View style={styles.seal}>
                <Text style={styles.sealSmall}>{upTo ? t('لحد', 'up to') : t('خصم', 'off')}</Text>
                <Text style={styles.sealValue}>{`${lead?.percent}%`}</Text>
              </View>
              <View style={{ flex: 1, alignItems: edge }}>
                <Text style={[styles.seasonTitle, text]}>{(locale === 'ar' ? lead?.titleAr : lead?.titleEn) || lead?.titleAr || t('عرض مميّز', 'Featured offer')}</Text>
                <Text style={[styles.seasonNote, text]}>{ends ? t('الأسعار هي بتخلص بعد:', 'These prices end in:') : t('لفترة محدودة', 'For a limited time')}</Text>
              </View>
            </View>
            {ends ? <View style={{ alignItems: 'center' }}><Countdown endsAt={ends} locale={locale} /></View> : null}
          </LinearGradient>
        </Reveal>
        <View style={styles.list}>{cards(season, false)}</View>
        {section('ending', 'timer-sand', t('آخر فرصة', 'Last chance'), t('بتخلص خلال يومين، وبعدها بيرجع السعر العادي.', 'They end within two days, then the regular price is back.'), ending)}
        {section('ongoing', 'tag-heart-outline', t('عروض مستمرة', 'Ongoing offers'), t('خصومات حلوة على منتجات مختارة.', 'Great discounts on selected products.'), ongoing)}
      </>
    );
  }

  return (
    <PerkScreen
      onRefresh={() => void query.refetch()}
      overlay={<CartActionToast feedback={toast.feedback} locale={locale} onDismiss={toast.clearCartFeedback} />}
      refreshing={query.isRefetching}
      testID="offers"
      title={t('العروض', 'Offers')}
    >
      <RoyalTeaser />
      {royal?.available && royal.revealed ? (
        <PerkButton icon="crown" label={t('عرضك الملكي لسا شغّال، شوفه', 'Your royal offer is still on')} onPress={() => router.push('/royal' as never)} testID="offers-royal" />
      ) : null}
      {content}
    </PerkScreen>
  );
}

const styles = StyleSheet.create({
  list: { gap: 12 },
  season: { borderRadius: 26, borderWidth: 1.5, borderColor: '#f2a516', padding: 16, gap: 14 },
  seasonTop: { alignItems: 'center', gap: 14 },
  seal: { width: 82, height: 82, borderRadius: 41, backgroundColor: '#f9b021', borderWidth: 3, borderColor: '#ffd361', alignItems: 'center', justifyContent: 'center' },
  sealSmall: { fontFamily: 'Cairo_600SemiBold', fontSize: 11, lineHeight: 16, color: '#3a1a06' },
  sealValue: { fontFamily: 'Cairo_700Bold', fontSize: 23, lineHeight: 32, color: '#3a1a06' },
  seasonTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 23, lineHeight: 36, color: '#ffd361' },
  seasonNote: { fontFamily: 'Cairo_500Medium', fontSize: 13, lineHeight: 22, color: '#ffefcc' },
  heading: { alignItems: 'center', gap: 10, marginTop: 6 },
  headingIcon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  headingTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 19, lineHeight: 30 },
  headingNote: { fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 20 },
});
