import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { CatalogProduct } from '@workspace/api-client-react';
import { HorizontalRow } from '@/components/HorizontalRow';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  getCatalogPricePresentation,
  resolveCatalogImage,
} from '@/lib/guestHomeCatalog';
import { Countdown } from '@/components/Countdown';
import { HoneyProductCard } from '@/components/HoneyProductCard';

type Locale = 'ar' | 'en';

export type ProductDetailViewProps = {
  product: CatalogProduct;
  familyVariants?: CatalogProduct[];
  relatedProducts: CatalogProduct[];
  locale: Locale;
  professionalAccess: boolean;
  professionalPending?: boolean;
  isWishlisted: boolean;
  isLoading?: boolean;
  relatedLoading?: boolean;
  cartLoading?: boolean;
  pendingCartProductIds?: string[];
  wishlistLoading?: boolean;
  statusNotice?: string | null;
  onBack: () => void;
  onToggleFavorite: () => void;
  onAddToCart: (product: CatalogProduct, quantity: number) => void;
  onSelectVariant: (product: CatalogProduct) => void;
  onOpenRelated: (product: CatalogProduct) => void;
};

export function ProductDetailView({
  product,
  familyVariants = [],
  relatedProducts,
  locale,
  professionalAccess,
  professionalPending = false,
  isWishlisted,
  isLoading = false,
  relatedLoading = false,
  cartLoading = false,
  pendingCartProductIds = [],
  wishlistLoading = false,
  statusNotice,
  onBack,
  onToggleFavorite,
  onAddToCart,
  onSelectVariant,
  onOpenRelated,
}: ProductDetailViewProps) {
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isArabic = locale === 'ar';
  const direction = isArabic ? 'rtl' : 'ltr';
  const topInset = Platform.OS === 'web' ? 67 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : insets.bottom;
  const copy = isArabic
    ? {
        back: 'العودة',
        details: 'تفاصيل المنتج',
        sample: 'عينة',
        weight: 'الوزن',
        origin: 'المنشأ',
        available: 'متوفر',
        unavailable: 'غير متوفر حاليًا',
        notOrderable: 'غير متاح للشراء',
        quantity: 'الكمية',
        add: 'أضف إلى السلة',
        related: 'منتجات ذات صلة',
        loading: 'جارٍ تحميل التفاصيل…',
        favoriteAdd: 'أضف إلى المفضلة',
        favoriteRemove: 'إزالة من المفضلة',
        zoom: 'تكبير صورة المنتج',
        close: 'إغلاق الصورة',
        sizes: 'الأحجام',
        sizeUnavailable: 'غير متوفر',
      }
    : {
        back: 'Back',
        details: 'Product details',
        sample: 'Sample',
        weight: 'Weight',
        origin: 'Origin',
        available: 'Available',
        unavailable: 'Currently unavailable',
        notOrderable: 'Not available to order',
        quantity: 'Quantity',
        add: 'Add to cart',
        related: 'Related products',
        loading: 'Loading product details…',
        favoriteAdd: 'Add to wishlist',
        favoriteRemove: 'Remove from wishlist',
        zoom: 'Zoom product image',
        close: 'Close image',
        sizes: 'Available sizes',
        sizeUnavailable: 'Unavailable',
      };

  const orderedImages = useMemo(
    () =>
      [...(product.images ?? [])].sort((a, b) => {
        if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1;
        return a.sortOrder - b.sortOrder;
      }),
    [product.images],
  );
  const benefits = (isArabic ? product.benefitsAr : product.benefitsEn) ?? [];
  const [selectedImageId, setSelectedImageId] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<string[]>([]);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [quantity, setQuantity] = useState(1);

  const activeImage =
    orderedImages.find((image) => image.id === selectedImageId) ??
    orderedImages[0];
  const imageSource = resolveCatalogImage(activeImage?.imageRef);
  const imageFailed = Boolean(
    activeImage && failedImages.includes(activeImage.id),
  );
  const localizedName = (isArabic ? product.nameAr : product.nameEn).trim();
  const localizedCategory = (
    isArabic ? product.category.nameAr : product.category.nameEn
  ).trim();
  const name = localizedName || localizedCategory;
  const description = (
    isArabic ? product.descriptionAr : product.descriptionEn
  ).trim();
  const origin = (isArabic ? product.originAr : product.originEn)?.trim() ?? '';
  const validWeight =
    Number.isFinite(product.weight) &&
    product.weight !== null &&
    product.weight > 0 &&
    (product.weightUnit === 'g' || product.weightUnit === 'kg');
  const weightUnit =
    isArabic && product.weightUnit === 'g'
      ? 'جم'
      : isArabic && product.weightUnit === 'kg'
        ? 'كجم'
        : product.weightUnit;
  const price = getCatalogPricePresentation(
    product,
    locale,
    professionalAccess,
  );
  const canAdd = product.canPurchase && !cartLoading;
  const visibleFamilyVariants = familyVariants.length > 1
    ? familyVariants
    : [];
  const imageAlt = activeImage
    ? (isArabic ? activeImage.altAr : activeImage.altEn)?.trim() || name
    : name;
  const imageHeight = Math.min(Math.max(width * 0.72, 250), 390);

  const markImageFailed = (id?: string) => {
    if (id) setFailedImages((current) => (current.includes(id) ? current : [...current, id]));
  };
  const changeQuantity = (delta: number) =>
    setQuantity((current) => Math.max(1, current + delta));

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          {
            borderBottomColor: colors.border,
            flexDirection: isArabic ? 'row-reverse' : 'row',
            paddingTop: topInset,
            minHeight: 54 + topInset,
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={copy.back}
          onPress={onBack}
          style={styles.headerButton}
          testID="product-detail-back"
        >
          <MaterialCommunityIcons
            name={isArabic ? 'arrow-right' : 'arrow-left'}
            size={22}
            color={colors.foreground}
          />
        </Pressable>
        <Text
          numberOfLines={1}
          style={[
            styles.headerTitle,
            { color: colors.foreground, writingDirection: direction },
          ]}
        >
          {copy.details}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isWishlisted ? copy.favoriteRemove : copy.favoriteAdd}
          accessibilityState={{ selected: isWishlisted, disabled: wishlistLoading }}
          disabled={wishlistLoading}
          onPress={onToggleFavorite}
          style={styles.headerButton}
          testID="product-detail-favorite"
        >
          {wishlistLoading ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <MaterialCommunityIcons
              name={isWishlisted ? 'heart' : 'heart-outline'}
              size={22}
              color={isWishlisted ? colors.primary : colors.foreground}
            />
          )}
        </Pressable>
      </View>

      {isLoading ? (
        <View style={styles.loadingState} testID="product-detail-loading">
          <View style={[styles.loadingImage, { backgroundColor: colors.secondary }]} />
          <View style={[styles.loadingLine, { backgroundColor: colors.secondary, width: '64%' }]} />
          <View style={[styles.loadingLine, { backgroundColor: colors.secondary, width: '88%' }]} />
          <Text style={[styles.loadingLabel, { color: colors.mutedForeground, writingDirection: direction }]}>
            {copy.loading}
          </Text>
        </View>
      ) : (
        <>
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            testID="product-detail-scroll"
          >
            <View style={[styles.heroFrame, { backgroundColor: colors.secondary, height: imageHeight }]}>
              {imageSource && !imageFailed ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={copy.zoom}
                  onPress={() => setZoomOpen(true)}
                  style={styles.heroPressable}
                  testID="product-detail-zoom"
                >
                  <Image
                    accessibilityLabel={imageAlt}
                    onError={() => markImageFailed(activeImage?.id)}
                    resizeMode="cover"
                    source={imageSource}
                    style={styles.heroImage}
                  />
                  <View style={[styles.zoomHint, { backgroundColor: colors.card }]}>
                    <MaterialCommunityIcons name="magnify-plus-outline" size={17} color={colors.foreground} />
                  </View>
                </Pressable>
              ) : (
                <View style={styles.imageFallback} testID="product-detail-image-fallback">
                  <MaterialCommunityIcons name="hexagon-outline" size={42} color={colors.mutedForeground} />
                </View>
              )}
              {product.isSample ? (
                <View style={[styles.sampleBadge, { backgroundColor: colors.card }]}>
                  <Text style={[styles.sampleText, { color: colors.foreground, writingDirection: direction }]}>
                    {copy.sample}
                  </Text>
                </View>
              ) : null}
              <View
                style={[
                  styles.availabilityBadge,
                  {
                    backgroundColor:
                      product.availability === 'available' ? colors.primary : colors.card,
                  },
                ]}
              >
                <View
                  style={[
                    styles.availabilityDot,
                    {
                      backgroundColor:
                        product.availability === 'available'
                          ? colors.primaryForeground
                          : colors.mutedForeground,
                    },
                  ]}
                />
                <Text
                  style={[
                    styles.availabilityText,
                    {
                      color:
                        product.availability === 'available'
                          ? colors.primaryForeground
                          : colors.mutedForeground,
                      writingDirection: direction,
                    },
                  ]}
                >
                  {product.availability === 'available' ? copy.available : copy.unavailable}
                </Text>
              </View>
            </View>

            {orderedImages.length > 1 ? (
              <HorizontalRow
                rtl={isArabic}
                contentContainerStyle={styles.thumbnailRow}
                testID="product-detail-thumbnails"
              >
                {orderedImages.map((image) => {
                  const source = resolveCatalogImage(image.imageRef);
                  const failed = failedImages.includes(image.id);
                  const selected = (activeImage?.id ?? '') === image.id;
                  return (
                    <Pressable
                      key={image.id}
                      accessibilityRole="button"
                      accessibilityLabel={(isArabic ? image.altAr : image.altEn)?.trim() || name}
                      accessibilityState={{ selected }}
                      onPress={() => setSelectedImageId(image.id)}
                      style={[
                        styles.thumbnail,
                        {
                          borderColor: selected ? colors.primary : colors.border,
                          backgroundColor: colors.secondary,
                        },
                      ]}
                      testID={`product-detail-thumbnail-${image.id}`}
                    >
                      {source && !failed ? (
                        <Image
                          accessibilityLabel={(isArabic ? image.altAr : image.altEn)?.trim() || name}
                          onError={() => markImageFailed(image.id)}
                          resizeMode="cover"
                          source={source}
                          style={styles.thumbnailImage}
                        />
                      ) : (
                        <MaterialCommunityIcons name="hexagon-outline" size={22} color={colors.mutedForeground} />
                      )}
                    </Pressable>
                  );
                })}
              </HorizontalRow>
            ) : null}

            <View style={[styles.summaryCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text
                style={[
                  styles.productName,
                  { color: colors.foreground, writingDirection: direction, textAlign: isArabic ? 'right' : 'left' },
                ]}
              >
                {name}
              </Text>
              {localizedCategory ? (
                <Text
                  style={[
                    styles.categoryLabel,
                    {
                      color: colors.mutedForeground,
                      writingDirection: direction,
                      textAlign: isArabic ? 'right' : 'left',
                    },
                  ]}
                >
                  {localizedCategory}
                </Text>
              ) : null}
              {visibleFamilyVariants.length > 0 ? (
                <View style={styles.variantSelector} testID="product-family-variants">
                  <Text
                    style={[
                      styles.variantTitle,
                      {
                        color: colors.foreground,
                        writingDirection: direction,
                        textAlign: isArabic ? 'right' : 'left',
                      },
                    ]}
                  >
                    {copy.sizes}
                  </Text>
                  <HorizontalRow
                    rtl={isArabic}
                    contentContainerStyle={styles.variantRow}
                  >
                    {visibleFamilyVariants.map((variant) => {
                      const selected = variant.id === product.id;
                      const sizeLabel =
                        (isArabic ? variant.sizeLabelAr : variant.sizeLabelEn)?.trim() ||
                        (variant.weight !== null
                          ? `${variant.weight} ${variant.weightUnit}`
                          : variant.slug);
                      return (
                        <Pressable
                          key={variant.id}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          onPress={() => onSelectVariant(variant)}
                          style={[
                            styles.variantChip,
                            {
                              backgroundColor: selected
                                ? colors.foreground
                                : colors.card,
                              borderColor: selected
                                ? colors.foreground
                                : colors.border,
                            },
                          ]}
                          testID={`product-variant-${variant.id}`}
                        >
                          <Text
                            style={[
                              styles.variantChipLabel,
                              {
                                color: selected
                                  ? colors.card
                                  : colors.foreground,
                                writingDirection: direction,
                              },
                            ]}
                          >
                            {sizeLabel}
                          </Text>
                          {variant.availability !== 'available' ? (
                            <Text
                              style={[
                                styles.variantUnavailable,
                                {
                                  color: selected
                                    ? colors.card
                                    : colors.mutedForeground,
                                  writingDirection: direction,
                                },
                              ]}
                            >
                              {copy.sizeUnavailable}
                            </Text>
                          ) : null}
                        </Pressable>
                      );
                    })}
                  </HorizontalRow>
                </View>
              ) : null}
              <View style={[styles.summaryMeta, { flexDirection: isArabic ? 'row-reverse' : 'row' }]}>
                <Text
                  style={[
                    styles.price,
                    {
                      color: price.available ? colors.foreground : colors.mutedForeground,
                      writingDirection: direction,
                      textAlign: isArabic ? 'right' : 'left',
                    },
                  ]}
                  testID="product-detail-price"
                >
                  {price.label}
                </Text>
                {validWeight ? (
                  <Text style={[styles.metaText, { color: colors.mutedForeground, writingDirection: direction }]}>
                    {copy.weight} · {product.weight} {weightUnit}
                  </Text>
                ) : null}
                {origin ? (
                  <Text style={[styles.metaText, { color: colors.mutedForeground, writingDirection: direction }]}>
                    {copy.origin} · {origin}
                  </Text>
                ) : null}
              </View>
              {product.offer ? (
                <View
                  style={[
                    styles.offer,
                    {
                      backgroundColor: colors.secondary,
                      flexDirection: isArabic ? 'row-reverse' : 'row',
                    },
                  ]}
                  testID="product-detail-offer"
                >
                  <View style={{ flex: 1, alignItems: isArabic ? 'flex-end' : 'flex-start' }}>
                    <Text style={[styles.offerTitle, { color: colors.secondaryForeground, writingDirection: direction }]}>
                      {isArabic ? `🔥 خصم ${product.offer.percent}%` : `🔥 ${product.offer.percent}% off`}
                    </Text>
                    <Text style={[styles.metaText, { color: colors.mutedForeground, writingDirection: direction }]}>
                      {isArabic ? 'بدل ' : 'was '}
                      <Text style={{ textDecorationLine: 'line-through' }}>
                        {product.offer.originalPrice.toLocaleString('en-US')}
                      </Text>
                    </Text>
                  </View>
                  <Countdown endsAt={product.offer.endsAt} locale={locale} />
                </View>
              ) : null}
              {professionalPending && !professionalAccess ? (
                <Text
                  style={[
                    styles.professionalNotice,
                    { color: colors.mutedForeground, writingDirection: direction },
                  ]}
                >
                  {isArabic
                    ? 'هاد السعر العادي. سعرك الخاص بيظهر بعد ما نوافق على حسابك.'
                    : 'This is the regular price. Your trade price shows once we approve your account.'}
                </Text>
              ) : null}
            </View>

            {benefits.length > 0 ? (
              <View style={[styles.descriptionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Text style={[styles.sectionTitle, { color: colors.foreground, writingDirection: direction, textAlign: isArabic ? 'right' : 'left' }]}>
                  {isArabic ? 'فوائده' : 'Benefits'}
                </Text>
                {benefits.map((benefit) => (
                  <View
                    key={`${benefit.label}-${benefit.text}`}
                    style={[styles.benefit, { flexDirection: isArabic ? 'row-reverse' : 'row' }]}
                  >
                    <View style={[styles.benefitIcon, { backgroundColor: colors.secondary }]}>
                      <MaterialCommunityIcons name="hexagon-slice-6" size={15} color={colors.link} />
                    </View>
                    <View style={{ flex: 1 }}>
                      {benefit.label ? (
                        <Text style={[styles.benefitLabel, { color: colors.foreground, writingDirection: direction, textAlign: isArabic ? 'right' : 'left' }]}>
                          {benefit.label}
                        </Text>
                      ) : null}
                      <Text style={[styles.description, { color: colors.mutedForeground, writingDirection: direction, textAlign: isArabic ? 'right' : 'left' }]}>
                        {benefit.text}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            ) : description ? (
              <View style={[styles.descriptionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Text style={[styles.sectionTitle, { color: colors.foreground, writingDirection: direction, textAlign: isArabic ? 'right' : 'left' }]}>
                  {isArabic ? 'وصف المنتج' : 'About this product'}
                </Text>
                <Text style={[styles.description, { color: colors.mutedForeground, writingDirection: direction, textAlign: isArabic ? 'right' : 'left' }]}>
                  {description}
                </Text>
              </View>
            ) : null}

            {relatedLoading || relatedProducts.length > 0 ? (
              <View style={[styles.relatedSection, { borderTopColor: colors.border }]}>
                <Text style={[styles.sectionTitle, { color: colors.foreground, writingDirection: direction, textAlign: isArabic ? 'right' : 'left' }]}>
                  {copy.related}
                </Text>
                {relatedLoading ? (
                  <View style={[styles.relatedLoading, { backgroundColor: colors.secondary }]} />
                ) : (
                <HorizontalRow
                  rtl={isArabic}
                  contentContainerStyle={styles.relatedRow}
                  testID="product-detail-related"
                >
                  {relatedProducts.map((related) => (
                    <View key={related.id} style={styles.relatedCard}>
                      <HoneyProductCard
                        product={related}
                        locale={locale}
                        professionalAccess={professionalAccess}
                        cartPending={pendingCartProductIds.includes(related.id)}
                        onOpen={() => onOpenRelated(related)}
                        onAddToCart={() => onAddToCart(related, 1)}
                      />
                    </View>
                  ))}
                </HorizontalRow>
                )}
              </View>
            ) : null}
          </ScrollView>

          {statusNotice ? (
            <View
              accessibilityRole="alert"
              style={[styles.notice, { backgroundColor: colors.secondary, borderColor: colors.border }]}
              testID="product-detail-status-notice"
            >
              <Text style={[styles.noticeText, { color: colors.foreground, writingDirection: direction }]}>
                {statusNotice}
              </Text>
            </View>
          ) : null}

          <View
            style={[
              styles.actionDock,
              {
                backgroundColor: colors.background,
                borderTopColor: colors.border,
                flexDirection: isArabic ? 'row-reverse' : 'row',
                paddingBottom: Math.max(bottomInset, 12),
              },
            ]}
          >
            <View style={[styles.quantityControl, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={isArabic ? 'زيادة الكمية' : 'Increase quantity'}
                onPress={() => changeQuantity(1)}
                style={styles.quantityButton}
                testID="product-detail-quantity-increase"
              >
                <MaterialCommunityIcons name="plus" size={19} color={colors.foreground} />
              </Pressable>
              <Text style={[styles.quantityValue, { color: colors.foreground }]} testID="product-detail-quantity">
                {quantity}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={isArabic ? 'تقليل الكمية' : 'Decrease quantity'}
                accessibilityState={{ disabled: quantity <= 1 }}
                disabled={quantity <= 1}
                onPress={() => changeQuantity(-1)}
                style={[styles.quantityButton, quantity <= 1 && styles.disabledControl]}
                testID="product-detail-quantity-decrease"
              >
                <MaterialCommunityIcons name="minus" size={19} color={colors.foreground} />
              </Pressable>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={copy.add}
              accessibilityState={{ disabled: !canAdd, busy: cartLoading }}
              disabled={!canAdd}
              onPress={() => onAddToCart(product, Math.max(1, quantity))}
              style={[
                styles.addButton,
                {
                  backgroundColor: colors.foreground,
                  opacity: canAdd ? 1 : 0.48,
                  flexDirection: isArabic ? 'row-reverse' : 'row',
                },
              ]}
              testID="product-detail-add-to-cart"
            >
              {cartLoading ? (
                <ActivityIndicator size="small" color={colors.card} />
              ) : (
                <MaterialCommunityIcons name="shopping-outline" size={19} color={colors.card} />
              )}
              <Text style={[styles.addLabel, { color: colors.card, writingDirection: direction }]}>
                {cartLoading
                  ? (isArabic ? 'جارٍ الإضافة…' : 'Adding…')
                  : product.canPurchase
                    ? copy.add
                    : copy.notOrderable}
              </Text>
            </Pressable>
          </View>
        </>
      )}

      <Modal
        animationType="fade"
        onRequestClose={() => setZoomOpen(false)}
        statusBarTranslucent
        transparent
        visible={zoomOpen && Boolean(imageSource) && !imageFailed}
      >
        <View style={[styles.zoomBackdrop, { backgroundColor: colors.background }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={copy.close}
            onPress={() => setZoomOpen(false)}
            style={[styles.zoomClose, { top: topInset + 12 }]}
            testID="product-detail-zoom-close"
          >
            <MaterialCommunityIcons name="close" size={24} color={colors.foreground} />
          </Pressable>
          {imageSource ? (
            <Image
              accessibilityLabel={imageAlt}
              onError={() => {
                markImageFailed(activeImage?.id);
                setZoomOpen(false);
              }}
              resizeMode="contain"
              source={imageSource}
              style={styles.zoomImage}
            />
          ) : null}
          <Text style={[styles.zoomCaption, { color: colors.mutedForeground, writingDirection: direction }]}>
            {imageAlt}
          </Text>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  offer: { alignItems: 'center', gap: 10, borderRadius: 16, padding: 11, marginTop: 12 },
  offerTitle: { fontFamily: 'Cairo_700Bold', fontSize: 15, lineHeight: 24 },
  benefit: { gap: 11, marginTop: 11 },
  benefitIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  benefitLabel: { fontFamily: 'Cairo_700Bold', fontSize: 13, lineHeight: 22 },
  root: { flex: 1, minHeight: 0 },
  scrollView: { flex: 1, minHeight: 0 },
  header: {
    minHeight: 54,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerButton: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    marginHorizontal: 8,
    fontFamily: 'ElMessiri_700Bold',
    fontSize: 15,
    textAlign: 'center',
  },
  scrollContent: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 22 },
  heroFrame: {
    width: '100%',
    borderRadius: 22,
    overflow: 'hidden',
    position: 'relative',
  },
  heroPressable: { width: '100%', height: '100%' },
  heroImage: { width: '100%', height: '100%' },
  imageFallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  zoomHint: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.9,
  },
  sampleBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  sampleText: { fontFamily: 'Cairo_500Medium', fontSize: 11 },
  availabilityBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
  },
  availabilityDot: { width: 6, height: 6, borderRadius: 3 },
  availabilityText: { fontFamily: 'Cairo_500Medium', fontSize: 11 },
  thumbnailRow: { gap: 10, paddingTop: 12, paddingBottom: 2 },
  thumbnail: {
    width: 78,
    height: 70,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbnailImage: { width: '100%', height: '100%' },
  summaryCard: {
    marginTop: 14,
    paddingHorizontal: 16,
    paddingVertical: 15,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 20,
  },
  productName: {
    fontFamily: 'Cairo_600SemiBold',
    fontSize: 21,
    lineHeight: 29,
  },
  categoryLabel: {
    marginTop: 3,
    fontFamily: 'Cairo_400Regular',
    fontSize: 12,
  },
  variantSelector: { marginTop: 14 },
  variantTitle: {
    fontFamily: 'Cairo_600SemiBold',
    fontSize: 13,
    marginBottom: 8,
  },
  variantRow: { gap: 8, paddingBottom: 2 },
  variantChip: {
    minHeight: 42,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  variantChipLabel: { fontFamily: 'Cairo_500Medium', fontSize: 12 },
  variantUnavailable: {
    marginTop: 2,
    fontFamily: 'Cairo_400Regular',
    fontSize: 9,
  },
  summaryMeta: {
    marginTop: 9,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 9,
    flexWrap: 'wrap',
  },
  price: { fontFamily: 'Cairo_700Bold', fontSize: 19 },
  metaText: { fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 18 },
  professionalNotice: {
    marginTop: 8,
    fontFamily: 'Cairo_400Regular',
    fontSize: 11,
    lineHeight: 17,
  },
  descriptionCard: {
    marginTop: 14,
    paddingHorizontal: 16,
    paddingVertical: 17,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 20,
  },
  sectionTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 16, lineHeight: 23 },
  description: { marginTop: 8, fontFamily: 'Cairo_400Regular', fontSize: 14, lineHeight: 23 },
  relatedSection: {
    marginTop: 18,
    paddingTop: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  relatedRow: { gap: 12, paddingTop: 12, paddingBottom: 6 },
  relatedCard: { width: 164 },
  relatedLoading: { height: 198, marginTop: 12, borderRadius: 18, opacity: 0.7 },
  actionDock: {
    paddingHorizontal: 16,
    paddingTop: 11,
    paddingBottom: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 10,
    alignItems: 'center',
  },
  quantityControl: {
    minWidth: 108,
    height: 48,
    paddingHorizontal: 5,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  quantityButton: { width: 34, height: 42, alignItems: 'center', justifyContent: 'center' },
  quantityValue: { minWidth: 20, textAlign: 'center', fontFamily: 'Cairo_600SemiBold', fontSize: 15 },
  disabledControl: { opacity: 0.45 },
  addButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 13,
  },
  addLabel: { fontFamily: 'Cairo_600SemiBold', fontSize: 14 },
  notice: {
    marginHorizontal: 16,
    marginBottom: 8,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  noticeText: { fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 18 },
  loadingState: { padding: 20, gap: 14 },
  loadingImage: { width: '100%', height: 260, borderRadius: 22, opacity: 0.75 },
  loadingLine: { height: 16, borderRadius: 8, opacity: 0.75 },
  loadingLabel: { fontFamily: 'Cairo_400Regular', fontSize: 13 },
  zoomBackdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 22 },
  zoomClose: {
    position: 'absolute',
    right: 18,
    zIndex: 1,
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomImage: { width: '100%', height: '78%' },
  zoomCaption: { marginTop: 15, fontFamily: 'Cairo_400Regular', fontSize: 13, textAlign: 'center' },
});
