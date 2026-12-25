import { formatSypAmount, useListProducts, type CatalogProduct } from '@workspace/api-client-react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Animated, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Countdown } from '@/components/Countdown';
import { PressableScale } from '@/components/motion/PressableScale';
import { Reveal } from '@/components/motion/Reveal';
import { useColors } from '@/hooks/useColors';
import { useLoop } from '@/lib/motion';

/** Current offers with one countdown to the nearest end. Hidden when there are none. */
export function OffersStrip({
  locale,
  onOpen,
}: {
  locale: 'ar' | 'en';
  onOpen: (product: CatalogProduct) => void;
}) {
  const colors = useColors();
  const isArabic = locale === 'ar';
  const row = isArabic ? 'row-reverse' : 'row';
  const flame = useLoop(700, { yoyo: true });
  const query = useListProducts(
    { featuredOnly: true, availability: 'available', limit: 24 },
    { query: { staleTime: 60_000, retry: 1 } },
  );
  const products = (query.data?.items ?? []).filter((product) => product.offer);
  if (products.length === 0) return null;

  const ends = products
    .map((product) => product.offer?.endsAt)
    .filter((date): date is string => Boolean(date))
    .sort();
  const title =
    products.map((p) => (isArabic ? p.offer?.titleAr : p.offer?.titleEn)).find(Boolean) ??
    (isArabic ? 'عروض اليوم' : 'Today’s offers');
  const cards = isArabic ? [...products].reverse() : products;

  return (
    <View style={[styles.panel, { backgroundColor: colors.foreground === '#ffefcc' ? colors.card : '#3a1a06' }]}>
      <View style={[styles.heading, { flexDirection: row }]}>
        <View style={{ flex: 1, alignItems: isArabic ? 'flex-end' : 'flex-start' }}>
          <View style={{ flexDirection: row, alignItems: 'center', gap: 6 }}>
            <Animated.Text
              style={[
                styles.title,
                {
                  transform: [
                    { scale: flame.interpolate({ inputRange: [0, 1], outputRange: [1, 1.2] }) },
                    { rotate: flame.interpolate({ inputRange: [0, 1], outputRange: ['-5deg', '6deg'] }) },
                  ],
                },
              ]}
            >
              🔥
            </Animated.Text>
            <Text numberOfLines={1} style={[styles.title, { flexShrink: 1 }]}>{title}</Text>
          </View>
          <Text style={styles.subtitle}>
            {ends.length > 0
              ? isArabic ? 'أول عرض بينتهي بعد' : 'First offer ends in'
              : isArabic ? 'لفترة محدودة' : 'For a limited time'}
          </Text>
        </View>
        <Countdown endsAt={ends[0]} locale={locale} />
      </View>
      <ScrollView
        contentContainerStyle={styles.list}
        horizontal
        ref={(ref) => {
          // Arabic starts from the right edge.
          if (isArabic) requestAnimationFrame(() => ref?.scrollToEnd({ animated: false }));
        }}
        showsHorizontalScrollIndicator={false}
        testID="home-offers"
      >
        {cards.map((product, index) => {
          const image = product.images[0]?.imageRef;
          return (
            <Reveal index={2 + (isArabic ? cards.length - 1 - index : index)} key={product.id}>
            <PressableScale
              accessibilityRole="button"
              onPress={() => onOpen(product)}
              style={[styles.card, { backgroundColor: colors.background }]}
              testID={`home-offer-${product.id}`}
            >
              {image ? <Image resizeMode="cover" source={{ uri: image }} style={styles.image} /> : null}
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{`-${product.offer?.percent}%`}</Text>
              </View>
              <Text numberOfLines={1} style={[styles.name, { color: colors.foreground }]}>
                {isArabic ? product.nameAr : product.nameEn}
              </Text>
              <Text style={[styles.oldPrice, { color: colors.mutedForeground }]}>
                {(product.offer?.originalPrice ?? 0).toLocaleString('en-US')}
              </Text>
              <Text numberOfLines={1} style={[styles.price, { color: colors.link }]}>
                {formatSypAmount(product.retailPrice ?? 0, locale)}
              </Text>
            </PressableScale>
            </Reveal>
          );
        })}
      </ScrollView>
      <PressableScale
        accessibilityRole="button"
        onPress={() => router.push('/offers' as never)}
        style={[styles.all, { flexDirection: row }]}
        testID="home-all-offers"
      >
        <Text style={styles.allText}>{isArabic ? 'شوف كل العروض' : 'See all offers'}</Text>
        <MaterialCommunityIcons color="#ffd361" name={isArabic ? 'arrow-left' : 'arrow-right'} size={18} />
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { borderRadius: 24, paddingVertical: 14, marginTop: 14, overflow: 'hidden' },
  heading: { alignItems: 'center', paddingHorizontal: 14, gap: 10, marginBottom: 12 },
  title: { fontFamily: 'ElMessiri_700Bold', fontSize: 17, lineHeight: 26, color: '#ffd361' },
  subtitle: { fontFamily: 'Cairo_400Regular', fontSize: 11, lineHeight: 17, color: '#ffefcc' },
  list: { paddingHorizontal: 14, gap: 10 },
  all: { alignItems: 'center', justifyContent: 'center', gap: 7, minHeight: 42, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(255,211,97,0.45)', marginHorizontal: 14, marginTop: 12 },
  allText: { fontFamily: 'Cairo_700Bold', fontSize: 13, lineHeight: 21, color: '#ffd361' },
  card: { width: 124, borderRadius: 18, padding: 8, alignItems: 'center' },
  image: { width: '100%', height: 96, borderRadius: 13 },
  badge: { position: 'absolute', top: 13, left: 13, backgroundColor: '#b91c1c', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 1 },
  badgeText: { fontFamily: 'Cairo_700Bold', fontSize: 11, lineHeight: 17, color: '#ffffff' },
  name: { fontFamily: 'Cairo_600SemiBold', fontSize: 12, lineHeight: 20, marginTop: 6 },
  oldPrice: { fontFamily: 'Cairo_400Regular', fontSize: 10, lineHeight: 14, textDecorationLine: 'line-through' },
  price: { fontFamily: 'Cairo_700Bold', fontSize: 12, lineHeight: 19 },
});
