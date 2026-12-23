import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type {
  CatalogProduct,
  ProductCategory,
} from '@workspace/api-client-react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HorizontalRow } from '@/components/HorizontalRow';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import {
  getCatalogPricePresentation,
  resolveCatalogImage,
} from '@/lib/guestHomeCatalog';
import { HoneycombBackground } from '@/components/HoneycombBackground';
import {
  GuestBottomNavigation,
  type GuestNavigationTab,
} from '@/components/GuestBottomNavigation';

export type SearchLocale = 'ar' | 'en';

export type RecentSearchItem = {
  id: string;
  term: string;
};

export type SearchScreenViewProps = {
  locale: SearchLocale;
  query: string;
  searchEnabled: boolean;
  onBack: () => void;
  onQueryChange: (query: string) => void;
  onSubmitQuery: (query: string) => void;
  onClearQuery: () => void;
  recentSearchItems: RecentSearchItem[];
  onSelectRecentSearch: (item: RecentSearchItem) => void;
  onRemoveRecentSearch: (item: RecentSearchItem) => void;
  onClearRecentSearches: () => void;
  categories: ProductCategory[];
  onSelectCategory: (category: ProductCategory) => void;
  productSuggestions: CatalogProduct[];
  searchResults: CatalogProduct[];
  resultCount?: number | null;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  hasMore?: boolean;
  isLoadingMore?: boolean;
  onLoadMore?: () => void;
  onOpenFilters: () => void;
  wishlistIds: readonly string[];
  onToggleFavorite: (product: CatalogProduct) => void;
  cartPendingIds?: readonly string[];
  wishlistPendingIds?: readonly string[];
  onOpenProduct: (product: CatalogProduct) => void;
  onAddToCart: (product: CatalogProduct) => void;
  onNavigate: (tab: GuestNavigationTab) => void;
  statusNotice?: string | null;
  professionalAccess?: boolean;
};

export function SearchScreenView({
  locale,
  query,
  searchEnabled,
  onBack,
  onQueryChange,
  onSubmitQuery,
  onClearQuery,
  recentSearchItems,
  onSelectRecentSearch,
  onRemoveRecentSearch,
  onClearRecentSearches,
  categories,
  onSelectCategory,
  productSuggestions,
  searchResults,
  resultCount = null,
  isLoading = false,
  error = null,
  onRetry,
  hasMore = false,
  isLoadingMore = false,
  onLoadMore,
  onOpenFilters,
  wishlistIds,
  onToggleFavorite,
  cartPendingIds = [],
  wishlistPendingIds = [],
  onOpenProduct,
  onAddToCart,
  onNavigate,
  statusNotice,
  professionalAccess = false,
}: SearchScreenViewProps) {
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const isArabic = locale === 'ar';
  const direction = isArabic ? 'rtl' : 'ltr';
  const bottomInset = Platform.OS === 'web' ? 34 : insets.bottom;
  const canSearch = searchEnabled && query.trim().length > 1;
  const copy = isArabic
    ? {
        searchPlaceholder: 'ابحث عن منتجات العسل',
        search: 'بحث',
        clearSearch: 'مسح البحث',
        recent: 'عمليات البحث الأخيرة',
        clearRecent: 'مسح الكل',
        removeRecent: (term: string) => `إزالة ${term} من عمليات البحث الأخيرة`,
        categories: 'تصنيفات مقترحة',
        results: 'نتائج البحث',
        filters: 'تصفية',
        retry: 'إعادة المحاولة',
        loading: 'جارٍ البحث في المنتجات…',
        empty: 'لا توجد منتجات مطابقة',
        emptyHint: 'جرّب كلمة بحث أخرى أو تصفح التصنيفات.',
        initialTitle: 'ابحث في كتالوج عسل إسراء الملكي',
        initialHint: 'اكتب اسم المنتج أو اختر تصنيفًا للبدء.',
        minQuery: 'أدخل حرفين على الأقل لبدء البحث.',
        suggestions: 'اقتراحات المنتجات',
        openProduct: (name: string) => `عرض ${name}`,
        favoriteAdd: (name: string) => `أضف ${name} إلى المفضلة`,
        favoriteRemove: (name: string) => `إزالة ${name} من المفضلة`,
        addToCart: (name: string) => `أضف ${name} إلى السلة`,
        adding: 'جارٍ الإضافة',
        loadMore: 'عرض المزيد',
        unavailable: 'غير متوفر حاليًا',
      }
    : {
        searchPlaceholder: 'Search honey products',
        search: 'Search',
        clearSearch: 'Clear search',
        recent: 'Recent searches',
        clearRecent: 'Clear all',
        removeRecent: (term: string) => `Remove ${term} from recent searches`,
        categories: 'Suggested categories',
        results: 'Search results',
        filters: 'Filters',
        retry: 'Try again',
        loading: 'Searching the catalog…',
        empty: 'No matching products',
        emptyHint: 'Try another search or browse the categories.',
        initialTitle: 'Search the Esraa Royal Honey catalog',
        initialHint: 'Enter a product name or choose a category to begin.',
        minQuery: 'Enter at least two characters to search.',
        suggestions: 'Product suggestions',
        openProduct: (name: string) => `View ${name}`,
        favoriteAdd: (name: string) => `Add ${name} to wishlist`,
        favoriteRemove: (name: string) => `Remove ${name} from wishlist`,
        addToCart: (name: string) => `Add ${name} to cart`,
        adding: 'Adding',
        loadMore: 'Load more',
        unavailable: 'Currently unavailable',
      };

  const visibleResults = canSearch ? searchResults : productSuggestions;
  const resultHeading = canSearch ? copy.results : copy.suggestions;

  return (
    <KeyboardAvoidingView
      behavior="padding"
      keyboardVerticalOffset={0}
      style={styles.root}
    >
      <View style={[styles.root, { backgroundColor: colors.background }]}>
      <HoneycombBackground />
      <View
        style={[
          styles.searchHeader,
          {
            borderBottomColor: colors.border,
            paddingTop: Platform.OS === 'web' ? Math.max(insets.top, 10) : insets.top,
            flexDirection: isArabic ? 'row-reverse' : 'row',
          },
        ]}
      >
        <View
          style={[
            styles.searchField,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              flexDirection: isArabic ? 'row-reverse' : 'row',
            },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={copy.search}
            accessibilityState={{ disabled: !canSearch }}
            disabled={!canSearch}
            onPress={() => onSubmitQuery(query.trim())}
            hitSlop={8}
            testID="honey-search-submit"
          >
            <MaterialCommunityIcons
              name="magnify"
              size={21}
              color={colors.foreground}
            />
          </Pressable>
          <TextInput
            accessibilityLabel={copy.searchPlaceholder}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={120}
            onChangeText={onQueryChange}
            onSubmitEditing={() => {
              if (canSearch) onSubmitQuery(query.trim());
            }}
            placeholder={copy.searchPlaceholder}
            placeholderTextColor={colors.mutedForeground}
            returnKeyType="search"
            style={[
              styles.searchInput,
              {
                color: colors.foreground,
                textAlign: isArabic ? 'right' : 'left',
                writingDirection: direction,
              },
            ]}
            testID="honey-search-input"
            value={query}
          />
          {query.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={copy.clearSearch}
              onPress={onClearQuery}
              hitSlop={8}
              testID="honey-search-clear"
            >
              <MaterialCommunityIcons
                name="close"
                size={20}
                color={colors.mutedForeground}
              />
            </Pressable>
          ) : null}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isArabic ? 'العودة' : 'Back'}
          onPress={onBack}
          style={[
            styles.submitButton,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
          testID="honey-search-back"
        >
          <MaterialCommunityIcons
            name={isArabic ? 'arrow-right' : 'arrow-left'}
            size={22}
            color={colors.foreground}
          />
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        testID="honey-search-scroll"
      >
        {statusNotice ? (
          <View
            accessibilityRole="alert"
            style={[
              styles.notice,
              { backgroundColor: colors.secondary, borderColor: colors.border },
            ]}
            testID="honey-search-status"
          >
            <Text
              style={[
                styles.noticeText,
                {
                  color: colors.foreground,
                  writingDirection: direction,
                  textAlign: isArabic ? 'right' : 'left',
                },
              ]}
            >
              {statusNotice}
            </Text>
          </View>
        ) : null}

        {recentSearchItems.length > 0 ? (
          <View style={styles.section}>
            <View
              style={[
                styles.sectionHeadingRow,
                { flexDirection: isArabic ? 'row-reverse' : 'row' },
              ]}
            >
              <Text
                style={[
                  styles.sectionTitle,
                  {
                    color: colors.foreground,
                    writingDirection: direction,
                    textAlign: isArabic ? 'right' : 'left',
                  },
                ]}
              >
                {copy.recent}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={copy.clearRecent}
                onPress={onClearRecentSearches}
                hitSlop={8}
                testID="honey-search-recent-clear"
              >
                <Text style={[styles.textAction, { color: colors.mutedForeground }]}>
                  {copy.clearRecent}
                </Text>
              </Pressable>
            </View>
            <HorizontalRow
              rtl={isArabic}
              contentContainerStyle={styles.chipRow}
              testID="honey-search-recents"
            >
              {recentSearchItems.map((item) => (
                <View
                  key={item.id}
                  style={[
                    styles.recentChip,
                    {
                      backgroundColor: colors.card,
                      borderColor: colors.border,
                      flexDirection: isArabic ? 'row-reverse' : 'row',
                    },
                  ]}
                >
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={item.term}
                    onPress={() => onSelectRecentSearch(item)}
                    style={styles.recentSelect}
                    testID={`honey-search-recent-${item.id}`}
                  >
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.chipText,
                        {
                          color: colors.foreground,
                          writingDirection: direction,
                        },
                      ]}
                    >
                      {item.term}
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={copy.removeRecent(item.term)}
                    onPress={() => onRemoveRecentSearch(item)}
                    hitSlop={7}
                    testID={`honey-search-recent-remove-${item.id}`}
                  >
                    <MaterialCommunityIcons
                      name="close"
                      size={15}
                      color={colors.mutedForeground}
                    />
                  </Pressable>
                </View>
              ))}
            </HorizontalRow>
          </View>
        ) : null}

        {categories.length > 0 ? (
          <View style={styles.section}>
            <Text
              style={[
                styles.sectionTitle,
                {
                  color: colors.foreground,
                  writingDirection: direction,
                  textAlign: isArabic ? 'right' : 'left',
                },
              ]}
            >
              {copy.categories}
            </Text>
            <View
              style={[
                styles.categoryGrid,
                { flexDirection: isArabic ? 'row-reverse' : 'row' },
              ]}
            >
              {categories.map((category) => {
                const categoryName = (isArabic
                  ? category.nameAr
                  : category.nameEn
                ).trim();
                return (
                  <Pressable
                    key={category.id}
                    accessibilityRole="button"
                    accessibilityLabel={categoryName}
                    onPress={() => onSelectCategory(category)}
                    style={[
                      styles.categoryItem,
                      {
                        backgroundColor: colors.card,
                        borderColor: colors.border,
                        flexDirection: isArabic ? 'row-reverse' : 'row',
                      },
                    ]}
                    testID={`honey-search-category-${category.id}`}
                  >
                    <MaterialCommunityIcons
                      name="hexagon-outline"
                      size={20}
                      color={colors.primary}
                    />
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.categoryName,
                        {
                          color: colors.foreground,
                          writingDirection: direction,
                          textAlign: isArabic ? 'right' : 'left',
                        },
                      ]}
                    >
                      {categoryName}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {!query.trim() &&
        recentSearchItems.length === 0 &&
        categories.length === 0 ? (
          <View
            style={[
              styles.stateCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
            testID="honey-search-initial-empty"
          >
            <MaterialCommunityIcons
              name="magnify"
              size={25}
              color={colors.mutedForeground}
            />
            <Text
              style={[
                styles.stateText,
                {
                  color: colors.foreground,
                  writingDirection: direction,
                  textAlign: 'center',
                },
              ]}
            >
              {copy.initialTitle}
            </Text>
            <Text
              style={[
                styles.stateText,
                {
                  color: colors.mutedForeground,
                  writingDirection: direction,
                  textAlign: 'center',
                },
              ]}
            >
              {copy.initialHint}
            </Text>
          </View>
        ) : null}

        {query.trim() && !canSearch ? (
          <Text
            style={[
              styles.loadingLabel,
              {
                color: colors.mutedForeground,
                writingDirection: direction,
                textAlign: isArabic ? 'right' : 'left',
                marginBottom: 16,
              },
            ]}
          >
            {copy.minQuery}
          </Text>
        ) : null}

        {canSearch || productSuggestions.length > 0 ? (
        <View style={styles.resultsSection}>
          <View
            style={[
              styles.resultsHeading,
              { flexDirection: isArabic ? 'row-reverse' : 'row' },
            ]}
          >
            <View
              style={[
                styles.resultsTitleGroup,
                { flexDirection: isArabic ? 'row-reverse' : 'row' },
              ]}
            >
              <Text
                style={[
                  styles.sectionTitle,
                  {
                    color: colors.foreground,
                    writingDirection: direction,
                    textAlign: isArabic ? 'right' : 'left',
                  },
                ]}
              >
                {resultHeading}
              </Text>
              {canSearch && !isLoading && resultCount !== null ? (
                <Text
                  style={[
                    styles.resultCount,
                    {
                      color: colors.mutedForeground,
                      writingDirection: direction,
                    },
                  ]}
                  testID="honey-search-result-count"
                >
                  ({resultCount})
                </Text>
              ) : null}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={copy.filters}
              onPress={onOpenFilters}
              style={[
                styles.filterAction,
                { flexDirection: isArabic ? 'row-reverse' : 'row' },
              ]}
              testID="honey-search-filters"
            >
              <MaterialCommunityIcons
                name="tune-variant"
                size={18}
                color={colors.foreground}
              />
              <Text
                style={[
                  styles.filterText,
                  { color: colors.foreground, writingDirection: direction },
                ]}
              >
                {copy.filters}
              </Text>
            </Pressable>
          </View>

          {isLoading ? (
            <View testID="honey-search-loading">
              {[0, 1, 2].map((item) => (
                <View
                  key={item}
                  style={[
                    styles.skeletonRow,
                    {
                      backgroundColor: colors.card,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <View style={[styles.skeletonImage, { backgroundColor: colors.secondary }]} />
                  <View style={styles.skeletonCopy}>
                    <View style={[styles.skeletonLine, { backgroundColor: colors.secondary, width: '76%' }]} />
                    <View style={[styles.skeletonLine, { backgroundColor: colors.secondary, width: '48%' }]} />
                    <View style={[styles.skeletonLine, { backgroundColor: colors.secondary, width: '32%' }]} />
                  </View>
                </View>
              ))}
              <Text
                style={[
                  styles.loadingLabel,
                  { color: colors.mutedForeground, writingDirection: direction },
                ]}
              >
                {copy.loading}
              </Text>
            </View>
          ) : error ? (
            <View
              style={[
                styles.stateCard,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
              testID="honey-search-error"
            >
              <MaterialCommunityIcons
                name="alert-circle-outline"
                size={25}
                color={colors.mutedForeground}
              />
              <Text
                accessibilityRole="alert"
                style={[
                  styles.stateText,
                  {
                    color: colors.foreground,
                    writingDirection: direction,
                    textAlign: 'center',
                  },
                ]}
              >
                {error}
              </Text>
              {onRetry ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={onRetry}
                  style={[styles.retryButton, { backgroundColor: colors.foreground }]}
                  testID="honey-search-retry"
                >
                  <Text
                    style={[
                      styles.retryText,
                      { color: colors.card, writingDirection: direction },
                    ]}
                  >
                    {copy.retry}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : visibleResults.length > 0 ? (
            <View testID="honey-search-results">
              {visibleResults.map((product) => (
                <SearchProductRow
                  key={product.id}
                  product={product}
                  locale={locale}
                  professionalAccess={professionalAccess}
                  isWishlisted={wishlistIds.includes(product.id)}
                  isCartPending={cartPendingIds.includes(product.id)}
                  isWishlistPending={wishlistPendingIds.includes(product.id)}
                  onOpen={() => onOpenProduct(product)}
                  onToggleFavorite={() => onToggleFavorite(product)}
                  onAddToCart={() => onAddToCart(product)}
                />
              ))}
              {hasMore && onLoadMore ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ disabled: isLoadingMore, busy: isLoadingMore }}
                  disabled={isLoadingMore}
                  onPress={onLoadMore}
                  style={[
                    styles.loadMoreButton,
                    {
                      borderColor: colors.border,
                      backgroundColor: colors.card,
                      flexDirection: isArabic ? 'row-reverse' : 'row',
                    },
                  ]}
                  testID="honey-search-load-more"
                >
                  {isLoadingMore ? (
                    <ActivityIndicator size="small" color={colors.primary} />
                  ) : null}
                  <Text
                    style={[
                      styles.loadMoreText,
                      { color: colors.foreground, writingDirection: direction },
                    ]}
                  >
                    {copy.loadMore}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : canSearch ? (
            <View
              style={[
                styles.emptyState,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
              testID="honey-search-empty"
            >
              <View style={[styles.emptyIcon, { backgroundColor: colors.secondary }]}>
                <MaterialCommunityIcons
                  name="magnify"
                  size={25}
                  color={colors.mutedForeground}
                />
              </View>
              <Text
                style={[
                  styles.emptyTitle,
                  { color: colors.foreground, writingDirection: direction },
                ]}
              >
                {copy.empty}
              </Text>
              <Text
                style={[
                  styles.emptyHint,
                  {
                    color: colors.mutedForeground,
                    writingDirection: direction,
                    textAlign: 'center',
                  },
                ]}
              >
                {copy.emptyHint}
              </Text>
            </View>
          ) : null}
        </View>
        ) : null}
      </ScrollView>

      <GuestBottomNavigation
        activeTab="categories"
        locale={locale}
        bottomInset={bottomInset}
        onNavigate={onNavigate}
      />
      </View>
    </KeyboardAvoidingView>
  );
}

type SearchProductRowProps = {
  product: CatalogProduct;
  locale: SearchLocale;
  professionalAccess: boolean;
  isWishlisted: boolean;
  isCartPending: boolean;
  isWishlistPending: boolean;
  onOpen: () => void;
  onToggleFavorite: () => void;
  onAddToCart: () => void;
};

function SearchProductRow({
  product,
  locale,
  professionalAccess,
  isWishlisted,
  isCartPending,
  isWishlistPending,
  onOpen,
  onToggleFavorite,
  onAddToCart,
}: SearchProductRowProps) {
  const colors = useOnboardingColors();
  const [imageFailed, setImageFailed] = useState(false);
  const isArabic = locale === 'ar';
  const direction = isArabic ? 'rtl' : 'ltr';
  const localizedName = (isArabic ? product.nameAr : product.nameEn).trim();
  const localizedCategory = (isArabic
    ? product.category.nameAr
    : product.category.nameEn
  ).trim();
  const name = localizedName || localizedCategory;
  const description = (
    isArabic ? product.descriptionAr : product.descriptionEn
  ).trim();
  const image = product.images[0];
  const imageSource = resolveCatalogImage(image?.imageRef);
  const imageAlt = (isArabic ? image?.altAr : image?.altEn)?.trim() || name;
  const origin = (isArabic ? product.originAr : product.originEn)?.trim() ?? '';
  const weightUnit =
    isArabic && product.weightUnit === 'g'
      ? 'جم'
      : isArabic && product.weightUnit === 'kg'
        ? 'كجم'
        : product.weightUnit;
  const price = getCatalogPricePresentation(product, locale, professionalAccess);
  const canAdd = product.canPurchase;
  const meta = [
    product.availability === 'available'
      ? isArabic
        ? 'متوفر'
        : 'Available'
      : isArabic
        ? 'غير متوفر حاليًا'
        : 'Currently unavailable',
    product.weight !== null && product.weight > 0
      ? `${product.weight} ${weightUnit}`
      : null,
    origin,
  ].filter((part): part is string => Boolean(part));

  return (
    <View
      style={[
        styles.resultRow,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          flexDirection: isArabic ? 'row-reverse' : 'row',
        },
      ]}
      testID={`honey-search-product-${product.id}`}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={name}
        onPress={onOpen}
        style={styles.productImageWrap}
        testID={`honey-search-product-open-${product.id}`}
      >
        {imageSource && !imageFailed ? (
          <Image
            accessibilityLabel={imageAlt}
            onError={() => setImageFailed(true)}
            resizeMode="cover"
            source={imageSource}
            style={styles.productImage}
          />
        ) : (
          <View
            style={[
              styles.imageFallback,
              { backgroundColor: colors.secondary },
            ]}
            testID={`honey-search-image-fallback-${product.id}`}
          >
            <MaterialCommunityIcons
              name="hexagon-outline"
              size={26}
              color={colors.mutedForeground}
            />
          </View>
        )}
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={name}
        onPress={onOpen}
        style={styles.productDetails}
      >
        <Text
          numberOfLines={1}
          style={[
            styles.productName,
            {
              color: colors.foreground,
              writingDirection: direction,
              textAlign: isArabic ? 'right' : 'left',
            },
          ]}
        >
          {name}
        </Text>
        {description ? (
          <Text
            numberOfLines={2}
            style={[
              styles.productDescription,
              {
                color: colors.mutedForeground,
                writingDirection: direction,
                textAlign: isArabic ? 'right' : 'left',
              },
            ]}
          >
            {description}
          </Text>
        ) : null}
        {meta.length > 0 ? (
          <Text
            numberOfLines={1}
            style={[
              styles.productMeta,
              {
                color: colors.mutedForeground,
                writingDirection: direction,
                textAlign: isArabic ? 'right' : 'left',
              },
            ]}
          >
            {meta.join(' · ')}
          </Text>
        ) : null}
        <Text
          numberOfLines={1}
          style={[
            styles.productPrice,
            {
              color: price.available ? colors.foreground : colors.mutedForeground,
              writingDirection: direction,
              textAlign: isArabic ? 'right' : 'left',
            },
          ]}
        >
          {price.label}
        </Text>
      </Pressable>

      <View style={styles.productActions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            isWishlisted
              ? (isArabic ? `إزالة ${name} من المفضلة` : `Remove ${name} from wishlist`)
              : (isArabic ? `أضف ${name} إلى المفضلة` : `Add ${name} to wishlist`)
          }
          accessibilityState={{ selected: isWishlisted, disabled: isWishlistPending, busy: isWishlistPending }}
          disabled={isWishlistPending}
          onPress={onToggleFavorite}
          hitSlop={7}
          testID={`honey-search-favorite-${product.id}`}
        >
          {isWishlistPending ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <MaterialCommunityIcons
              name={isWishlisted ? 'heart' : 'heart-outline'}
              size={19}
              color={isWishlisted ? colors.primary : colors.mutedForeground}
            />
          )}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isArabic ? `أضف ${name} إلى السلة` : `Add ${name} to cart`}
          accessibilityState={{ disabled: !canAdd || isCartPending, busy: isCartPending }}
          disabled={!canAdd || isCartPending}
          onPress={onAddToCart}
          style={[
            styles.rowCartButton,
            {
              backgroundColor: colors.secondary,
              opacity: canAdd ? 1 : 0.45,
            },
          ]}
          testID={`honey-search-add-${product.id}`}
        >
          {isCartPending ? (
            <ActivityIndicator size="small" color={colors.foreground} />
          ) : (
            <MaterialCommunityIcons
              name="cart-plus"
              size={18}
              color={colors.foreground}
            />
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, minHeight: 0 },
  searchHeader: {
    paddingHorizontal: 18,
    paddingBottom: 14,
    gap: 10,
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  searchField: {
    flex: 1,
    minWidth: 0,
    height: 52,
    paddingHorizontal: 14,
    gap: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 17,
    alignItems: 'center',
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    fontFamily: 'Cairo_400Regular',
    fontSize: 15,
  },
  submitButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { flex: 1, minHeight: 0 },
  content: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 22 },
  section: { marginBottom: 25 },
  sectionHeadingRow: {
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 13,
  },
  sectionTitle: {
    fontFamily: 'ElMessiri_700Bold',
    fontSize: 16,
    lineHeight: 23,
  },
  textAction: { fontFamily: 'Cairo_500Medium', fontSize: 12 },
  chipRow: { gap: 9, paddingVertical: 1 },
  recentChip: {
    minHeight: 40,
    maxWidth: 220,
    paddingLeft: 14,
    paddingRight: 11,
    gap: 9,
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 22,
  },
  recentSelect: { maxWidth: 170, justifyContent: 'center' },
  chipText: { fontFamily: 'Cairo_400Regular', fontSize: 13 },
  categoryGrid: { gap: 10, flexWrap: 'wrap', marginTop: 13 },
  categoryItem: {
    flexGrow: 1,
    flexBasis: '45%',
    minHeight: 58,
    paddingHorizontal: 14,
    gap: 10,
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 18,
  },
  categoryName: { flex: 1, fontFamily: 'Cairo_500Medium', fontSize: 14 },
  resultsSection: { marginTop: 0 },
  resultsTitleGroup: { alignItems: 'center', gap: 7 },
  resultsHeading: {
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 13,
  },
  resultCount: { fontFamily: 'Cairo_500Medium', fontSize: 12 },
  filterAction: { alignItems: 'center', gap: 5, minHeight: 34, justifyContent: 'center' },
  filterText: { fontFamily: 'Cairo_500Medium', fontSize: 12 },
  resultRow: {
    minHeight: 108,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 21,
    marginBottom: 11,
    padding: 10,
    alignItems: 'center',
    gap: 11,
  },
  productImageWrap: {
    width: 82,
    height: 82,
    overflow: 'hidden',
    borderRadius: 15,
  },
  productImage: { width: '100%', height: '100%' },
  imageFallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  productDetails: { flex: 1, minWidth: 0, justifyContent: 'center', gap: 4 },
  productName: { fontFamily: 'Cairo_600SemiBold', fontSize: 14, lineHeight: 20 },
  productDescription: { fontFamily: 'Cairo_400Regular', fontSize: 11, lineHeight: 15 },
  productMeta: { fontFamily: 'Cairo_400Regular', fontSize: 11, lineHeight: 16 },
  productPrice: { fontFamily: 'Cairo_600SemiBold', fontSize: 13, lineHeight: 19 },
  productActions: { alignItems: 'center', justifyContent: 'center', gap: 12, minWidth: 34 },
  rowCartButton: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skeletonRow: {
    minHeight: 108,
    marginBottom: 11,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 21,
  },
  skeletonImage: { width: 82, height: 82, borderRadius: 15, opacity: 0.75 },
  skeletonCopy: { flex: 1, gap: 10 },
  skeletonLine: { height: 10, borderRadius: 5, opacity: 0.8 },
  loadingLabel: {
    marginTop: 3,
    fontFamily: 'Cairo_400Regular',
    fontSize: 12,
    textAlign: 'center',
  },
  stateCard: {
    minHeight: 160,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 20,
  },
  stateText: { fontFamily: 'Cairo_400Regular', fontSize: 13, lineHeight: 20 },
  retryButton: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 13 },
  retryText: { fontFamily: 'Cairo_500Medium', fontSize: 13 },
  emptyState: {
    minHeight: 194,
    paddingHorizontal: 22,
    paddingVertical: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 22,
  },
  emptyIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { marginTop: 12, fontFamily: 'Cairo_600SemiBold', fontSize: 15 },
  emptyHint: { marginTop: 5, fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 19 },
  loadMoreButton: {
    minHeight: 44,
    marginTop: 3,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 15,
  },
  loadMoreText: { fontFamily: 'Cairo_500Medium', fontSize: 13 },
  notice: {
    marginBottom: 16,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 13,
  },
  noticeText: { fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 18 },
});
