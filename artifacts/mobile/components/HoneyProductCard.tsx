import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { CatalogProduct } from '@workspace/api-client-react';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { resolveCatalogImage } from '@/lib/guestHomeCatalog';

type HoneyProductCardProps = {
  product: CatalogProduct;
  locale: 'ar' | 'en';
  onOpen: () => void;
  onAddToCart: () => void;
  professionalAccess?: boolean;
};

export function HoneyProductCard({
  product,
  locale,
  onOpen,
  onAddToCart,
  professionalAccess = false,
}: HoneyProductCardProps) {
  const colors = useOnboardingColors();
  const isArabic = locale === 'ar';
  const name = isArabic ? product.nameAr : product.nameEn;
  const description = isArabic ? product.descriptionAr : product.descriptionEn;
  const origin = isArabic ? product.originAr : product.originEn;
  const mainImage = product.images[0];
  const imageSource = resolveCatalogImage(mainImage?.imageRef);
  const imageAlt = (isArabic ? mainImage?.altAr : mainImage?.altEn) ?? name;
  const weightUnit =
    product.weightUnit === 'g' && isArabic
      ? 'جم'
      : product.weightUnit === 'kg' && isArabic
        ? 'كجم'
        : product.weightUnit;
  const usesProfessionalPrice =
    professionalAccess || product.professionalPrice !== undefined;
  const price = usesProfessionalPrice
    ? (product.professionalPrice ?? null)
    : product.retailPrice;
  const priceLabel =
    price === null
      ? null
      : isArabic
        ? `${price} ر.س`
        : `SAR ${price}`;
  const metaParts = [`${product.weight} ${weightUnit}`, origin].filter(Boolean);

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          shadowColor: colors.foreground,
        },
      ]}
      testID={`product-card-${product.id}`}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={name}
        onPress={onOpen}
        testID={`product-details-${product.id}`}
      >
        <View style={styles.imageWrap}>
          {imageSource ? (
            <Image
              accessibilityLabel={imageAlt}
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
      </Pressable>

      <View
        style={[
          styles.footer,
          { flexDirection: isArabic ? 'row' : 'row-reverse' },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            isArabic ? `أضف ${name} إلى السلة` : `Add ${name} to cart`
          }
          accessibilityState={{
            disabled: product.availability !== 'available',
          }}
          disabled={product.availability !== 'available'}
          onPress={onAddToCart}
          style={[
            styles.cartButton,
            {
              backgroundColor: colors.foreground,
              opacity: product.availability === 'available' ? 1 : 0.45,
            },
          ]}
          testID={`product-add-${product.id}`}
        >
          <MaterialCommunityIcons
            name="cart-plus"
            size={18}
            color={colors.card}
          />
        </Pressable>
        {priceLabel ? (
          <Text
            style={[
              styles.price,
              {
                color: colors.foreground,
                writingDirection: isArabic ? 'rtl' : 'ltr',
              },
            ]}
          >
            {priceLabel}
          </Text>
        ) : (
          <Text
            style={[styles.priceUnavailable, { color: colors.mutedForeground }]}
          >
            {usesProfessionalPrice
              ? isArabic
                ? 'السعر المهني غير متاح'
                : 'Professional price unavailable'
              : isArabic
                ? 'السعر عند الطلب'
                : 'Price on request'}
          </Text>
        )}
      </View>
    </View>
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
    fontFamily: 'Inter_500Medium',
    fontSize: 9,
  },
  name: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 8,
  },
  meta: {
    fontFamily: 'Inter_400Regular',
    fontSize: 10,
    lineHeight: 15,
    textAlign: 'center',
    marginTop: 1,
  },
  description: {
    minHeight: 26,
    fontFamily: 'Inter_400Regular',
    fontSize: 9,
    lineHeight: 13,
    textAlign: 'center',
    marginTop: 3,
  },
  footer: {
    minHeight: 34,
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  cartButton: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  price: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 13,
  },
  priceUnavailable: {
    fontFamily: 'Inter_400Regular',
    fontSize: 10,
  },
});
