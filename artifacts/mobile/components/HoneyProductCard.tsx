import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Animated, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { CatalogProduct } from '@workspace/api-client-react';
import { PressableScale } from '@/components/motion/PressableScale';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { setFlyOrigin } from '@/lib/cart-fly';
import { usePressScale } from '@/lib/motion';
import {
  getCatalogPricePresentation,
  resolveCatalogImage,
} from '@/lib/guestHomeCatalog';

type HoneyProductCardProps = {
  product: CatalogProduct;
  locale: 'ar' | 'en';
  onOpen: () => void;
  onAddToCart: () => void;
  cartPending?: boolean;
  professionalAccess?: boolean;
};

export function HoneyProductCard({
  product,
  locale,
  onOpen,
  onAddToCart,
  cartPending = false,
  professionalAccess = false,
}: HoneyProductCardProps) {
  const colors = useOnboardingColors();
  const press = usePressScale(0.965);
  const cartButton = useRef<ComponentRef<typeof View>>(null);
  const isArabic = locale === 'ar';
  const localizedName = isArabic ? product.nameAr : product.nameEn;
  const name = localizedName.trim()
    ? localizedName.trim()
    : isArabic
      ? product.category.nameAr
      : product.category.nameEn;
  const description = (isArabic ? product.descriptionAr : product.descriptionEn).trim();
  const localizedOrigin = isArabic ? product.originAr : product.originEn;
  const origin = localizedOrigin?.trim() ?? '';
  const mainImage = product.images[0];
  const imageSource = resolveCatalogImage(mainImage?.imageRef);
  const [imageFailed, setImageFailed] = useState(false);
  const imageAlt = (isArabic ? mainImage?.altAr : mainImage?.altEn) ?? name;
  const weightUnit =
    product.weightUnit === 'g' && isArabic
      ? 'جم'
      : product.weightUnit === 'kg' && isArabic
        ? 'كجم'
        : product.weightUnit;
  const pricePresentation = getCatalogPricePresentation(
    product,
    locale,
    professionalAccess,
  );
  const metaParts = [
    product.weight !== null && product.weight > 0
      ? `${product.weight} ${weightUnit}`
      : null,
    origin,
  ].filter((part): part is string => Boolean(part));

  useEffect(() => {
    setImageFailed(false);
  }, [mainImage?.imageRef]);

  const addToCart = () => {
    cartButton.current?.measureInWindow((x, y, width, height) =>
      setFlyOrigin({ x: x + width / 2, y: y + height / 2, image: imageFailed ? null : imageSource ?? null }),
    );
    onAddToCart();
  };

  return (
    <Animated.View
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          shadowColor: colors.foreground,
          transform: [{ scale: press.scale }],
        },
      ]}
      testID={`product-card-${product.id}`}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={name}
        onPress={onOpen}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        testID={`product-details-${product.id}`}
      >
        <View style={styles.imageWrap}>
          {imageSource && !imageFailed ? (
            <Image
              accessibilityLabel={imageAlt}
              onError={() => setImageFailed(true)}
              resizeMode="cover"
              source={imageSource}
              style={styles.image}
            />
          ) : (
            <View
              style={[
                styles.imageFallback,
                { backgroundColor: colors.secondary },
              ]}
            >
              <MaterialCommunityIcons
                name="hexagon-outline"
                size={32}
                color={colors.mutedForeground}
              />
            </View>
          )}
          {product.availability === 'unavailable' ? (
            <View
              style={[styles.popularBadge, { backgroundColor: colors.card }]}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.popularText,
                  {
                    color: colors.mutedForeground,
                    writingDirection: isArabic ? 'rtl' : 'ltr',
                  },
                ]}
              >
                {isArabic ? 'غير متوفر حاليًا' : 'Currently unavailable'}
              </Text>
            </View>
          ) : product.isSample ? (
            <View
              style={[
                styles.popularBadge,
                { backgroundColor: colors.secondary },
              ]}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.popularText,
                  {
                    color: colors.foreground,
                    writingDirection: isArabic ? 'rtl' : 'ltr',
                  },
                ]}
              >
                {isArabic ? 'عينة' : 'Sample'}
              </Text>
            </View>
          ) : product.popular ? (
            <View
              style={[
                styles.popularBadge,
                { backgroundColor: colors.secondary },
              ]}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.popularText,
                  {
                    color: colors.foreground,
                    writingDirection: isArabic ? 'rtl' : 'ltr',
                  },
                ]}
              >
                {isArabic ? 'الأكثر طلبًا' : 'Popular'}
              </Text>
            </View>
          ) : null}
          {product.offer && product.availability !== 'unavailable' ? (
            <View style={styles.offerBadge}>
              <Text style={styles.offerText}>{`-${product.offer.percent}%`}</Text>
            </View>
          ) : null}
        </View>
        <Text
          numberOfLines={1}
          style={[
            styles.name,
            {
              color: colors.foreground,
              writingDirection: isArabic ? 'rtl' : 'ltr',
            },
          ]}
        >
          {name}
        </Text>
        <Text
          numberOfLines={1}
          style={[
            styles.meta,
            {
              color: colors.mutedForeground,
              writingDirection: isArabic ? 'rtl' : 'ltr',
            },
          ]}
        >
          {metaParts.join(' · ')}
        </Text>
        {description ? (
          <Text
            numberOfLines={2}
            style={[
              styles.description,
              {
                color: colors.mutedForeground,
                writingDirection: isArabic ? 'rtl' : 'ltr',
              },
            ]}
          >
            {description}
          </Text>
        ) : null}
      </Pressable>

      <View
        style={[
          styles.footer,
          { flexDirection: isArabic ? 'row' : 'row-reverse' },
        ]}
      >
        <View collapsable={false} ref={cartButton}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={
            isArabic ? `أضف ${name} إلى السلة` : `Add ${name} to cart`
          }
          accessibilityState={{
            disabled: !product.canPurchase || cartPending,
            busy: cartPending,
          }}
          disabled={!product.canPurchase || cartPending}
          onPress={addToCart}
          pressedScale={0.8}
          style={[
            styles.cartButton,
            {
              backgroundColor: colors.foreground,
              opacity:
                product.canPurchase && !cartPending ? 1 : 0.45,
            },
          ]}
          testID={`product-add-${product.id}`}
        >
          {cartPending ? (
            <ActivityIndicator size="small" color={colors.card} />
          ) : (
            <MaterialCommunityIcons
              name="cart-plus"
              size={18}
              color={colors.card}
            />
          )}
        </PressableScale>
        </View>
        <View
          accessible
          accessibilityLabel={pricePresentation.label}
          style={styles.priceBlock}
        >
          {product.offer && pricePresentation.available ? (
            <Text style={[styles.oldPrice, { color: colors.mutedForeground }]}>
              {product.offer.originalPrice.toLocaleString('en-US')}
            </Text>
          ) : null}
          <Text
            adjustsFontSizeToFit
            minimumFontScale={0.7}
            numberOfLines={pricePresentation.available ? 1 : 2}
            style={[
              pricePresentation.available
                ? styles.price
                : styles.priceUnavailable,
              {
                color: pricePresentation.available
                  ? colors.foreground
                  : colors.mutedForeground,
                writingDirection: isArabic ? 'rtl' : 'ltr',
              },
            ]}
          >
            {pricePresentation.amount ?? pricePresentation.label}
          </Text>
          {pricePresentation.currency ? (
            <Text
              adjustsFontSizeToFit
              minimumFontScale={0.7}
              numberOfLines={1}
              style={[
                styles.priceCurrency,
                {
                  color: colors.mutedForeground,
                  writingDirection: isArabic ? 'rtl' : 'ltr',
                },
              ]}
            >
              {pricePresentation.currency}
            </Text>
          ) : null}
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: 0,
    padding: 12,
    paddingBottom: 18,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  imageWrap: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  imageFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  popularBadge: {
    position: 'absolute',
    top: 7,
    right: 7,
    maxWidth: '84%',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  popularText: {
    fontFamily: 'Cairo_500Medium',
    fontSize: 9,
  },
  offerBadge: {
    position: 'absolute',
    bottom: 7,
    left: 7,
    paddingHorizontal: 9,
    paddingVertical: 1,
    borderRadius: 999,
    backgroundColor: '#b91c1c',
  },
  offerText: {
    fontFamily: 'Cairo_700Bold',
    fontSize: 11,
    lineHeight: 18,
    color: '#ffffff',
  },
  oldPrice: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 10,
    lineHeight: 14,
    textAlign: 'center',
    textDecorationLine: 'line-through',
  },
  name: {
    fontFamily: 'Cairo_600SemiBold',
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 8,
  },
  meta: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 10,
    lineHeight: 15,
    textAlign: 'center',
    marginTop: 1,
  },
  description: {
    minHeight: 26,
    fontFamily: 'Cairo_400Regular',
    fontSize: 9,
    lineHeight: 13,
    textAlign: 'center',
    marginTop: 3,
  },
  footer: {
    minHeight: 34,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 8,
  },
  cartButton: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  priceBlock: {
    flex: 1,
    minWidth: 0,
  },
  price: {
    fontFamily: 'Cairo_700Bold',
    fontSize: 16,
    lineHeight: 21,
    textAlign: 'center',
  },
  priceCurrency: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 10,
    lineHeight: 14,
    textAlign: 'center',
  },
  priceUnavailable: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 10,
    textAlign: 'center',
  },
});
