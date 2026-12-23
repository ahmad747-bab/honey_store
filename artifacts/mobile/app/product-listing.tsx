import { useEffect, useMemo, useState } from 'react';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';
import {
  FlatList,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  formatSypAmount,
  useGetProductFilterOptions,
  useGetCurrentUser,
  useListProductCategories,
  useListProducts,
} from '@workspace/api-client-react';
import type {
  CatalogProduct,
  ProductCategory,
} from '@workspace/api-client-react';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GuestBottomNavigation } from '@/components/GuestBottomNavigation';
import CatalogFiltersView from '@/components/CatalogFiltersView';
import { HoneycombBackground } from '@/components/HoneycombBackground';
import { HoneyProductCard } from '@/components/HoneyProductCard';
import { Reveal } from '@/components/motion/Reveal';
import { CartActionToast, useCartFeedback } from '@/components/CartActionToast';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { useCatalogFilters } from '@/hooks/useCatalogFilters';
import { useAuth } from '@/providers/AuthProvider';
import { useCart } from '@/providers/CartProvider';
import {
  cartActionMessage,
  cartAddSuccessMessage,
  cartFeedbackKind,
  isCartActionInProgress,
  logCartActionFailure,
} from '@/lib/cart-errors';

type Locale = 'ar' | 'en';

type CatalogPage = {
  cursor: string | null;
  items: CatalogProduct[];
  nextCursor: string | null;
  hasMore: boolean;
};

type CatalogPageState = {
  filterKey: string;
  cursor: string | undefined;
  pages: CatalogPage[];
};

const pageSize = 20;

export default function ProductListingScreen() {
  const {
    lang,
    categoryId,
    categorySlug,
    q,
    openFilters: openFiltersParam,
  } = useLocalSearchParams<{
    lang?: string;
    categoryId?: string;
    categorySlug?: string;
    q?: string;
    openFilters?: string;
  }>();
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const { accessToken, isSessionReady } = useAuth();
  const cart = useCart();
  const { addProduct: addCartProduct } = cart;
  const cartFeedback = useCartFeedback();
  const { locale } = useAppPreferences();
  const isArabic = locale === 'ar';
  const direction = isArabic ? 'rtl' : 'ltr';
  const topInset = Platform.OS === 'web' ? 0 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 0 : insets.bottom;
  const categoriesQuery = useListProductCategories({
    query: { staleTime: 60_000, retry: 1 },
  });
  const currentUserQuery = useGetCurrentUser({
    query: {
      enabled: isSessionReady && Boolean(accessToken),
      retry: false,
    },
  });
  const categories: ProductCategory[] = categoriesQuery.data?.items ?? [];
  const initialCategorySlug =
    categorySlug ??
    categories.find((category) => category.id === categoryId)?.slug ??
    null;
  const categoryReady =
    !categoryId ||
    Boolean(categorySlug) ||
    categories.some((category) => category.id === categoryId);

  const initialSearch = typeof q === 'string' ? q : '';
  const [search, setSearch] = useState(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearch);
  const filters = useCatalogFilters({
    query: debouncedSearch,
    initialCategory: initialCategorySlug,
    initiallyOpen: openFiltersParam === 'true',
    locale,
  });
  const selectedCategorySlug = filters.applied.category;
  const selectedCategory =
    categories.find((category) => category.slug === selectedCategorySlug) ??
    null;
  const filterOptionsCategory = filters.isOpen
    ? filters.draft.category
    : selectedCategorySlug;
  const filterOptionsQuery = useGetProductFilterOptions(
    {
      q: debouncedSearch.trim().length >= 2 ? debouncedSearch.trim() : undefined,
      category: filterOptionsCategory ?? undefined,
    },
    {
      query: {
        enabled: filters.isOpen,
        staleTime: 60_000,
        retry: 1,
        refetchOnWindowFocus: false,
      },
    },
  );
  const resolvedCategoryReady =
    categoryReady && filters.applied.category === initialCategorySlug;
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [pageState, setPageState] = useState<CatalogPageState>({
    filterKey: '',
    cursor: undefined,
    pages: [],
  });

  const isArabicName = (ar: string, en: string) => (isArabic ? ar : en);
  const pageFilterKey = JSON.stringify([
    locale,
    debouncedSearch,
    filters.appliedParams,
  ]);
  const activePageState =
    pageState.filterKey === pageFilterKey ? pageState : null;
  const cursor = activePageState?.cursor;
  const productsQuery = useListProducts(
    {
      q: debouncedSearch || undefined,
      ...filters.appliedParams,
      locale,
      featuredOnly: false,
      limit: pageSize,
      cursor,
    },
    {
      query: {
        enabled: resolvedCategoryReady,
        staleTime: 30_000,
        retry: 1,
        refetchOnWindowFocus: false,
      },
    },
  );
  const visibleProducts = useMemo(
    () => activePageState?.pages.flatMap((page) => page.items) ?? [],
    [activePageState],
  );
  const lastPage = activePageState?.pages.at(-1);
  const hasApprovedProfessionalAccess =
    currentUserQuery.data?.user.professionalAccess === true;

  useEffect(() => {
    const timeout = setTimeout(
      () => setDebouncedSearch(search.trim()),
      250,
    );
    return () => clearTimeout(timeout);
  }, [search]);

  useEffect(() => {
    if (!productsQuery.data) return;
    const pageCursor = cursor ?? null;
    const snapshot: CatalogPage = {
      cursor: pageCursor,
      items: productsQuery.data.items,
      nextCursor: productsQuery.data.nextCursor,
      hasMore: productsQuery.data.hasMore,
    };
    setPageState((previous) => {
      const current =
        previous.filterKey === pageFilterKey
          ? previous
          : { filterKey: pageFilterKey, cursor, pages: [] };
      const existingIndex = current.pages.findIndex(
        (page) => page.cursor === pageCursor,
      );
      if (existingIndex < 0) {
        return { ...current, pages: [...current.pages, snapshot] };
      }
      const pages = [...current.pages];
      pages[existingIndex] = snapshot;
      return { ...current, pages };
    });
  }, [cursor, pageFilterKey, productsQuery.data]);

  const closeFilters = filters.close;
  const openFilters = filters.open;
  const applyFilters = () => {
    if (filters.apply()) setActionNotice(null);
  };

  const loadMore = () => {
    if (!lastPage?.hasMore || !lastPage.nextCursor || productsQuery.isFetching) {
      return;
    }
    setPageState((previous) => ({
      filterKey: pageFilterKey,
      cursor: lastPage.nextCursor ?? undefined,
      pages:
        previous.filterKey === pageFilterKey
          ? previous.pages
          : activePageState?.pages ?? [],
    }));
  };

  const openCategories = () => {
    router.push({
      pathname: '/categories',
      params: { lang: locale },
    });
  };

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else openCategories();
  };

  const openProduct = (product: CatalogProduct) => {
    router.push({
      pathname: '/home',
      params: {
        lang: locale,
        categoryId: selectedCategory?.id ?? categoryId,
        categorySlug: product.category.slug || selectedCategorySlug || undefined,
        productId: product.id,
        productSlug: product.slug,
      },
    });
  };

  const addToCart = async (product: CatalogProduct) => {
    try {
      const action = await addCartProduct(product.id);
      cartFeedback.showCartFeedback(cartAddSuccessMessage(action, locale), 'success');
    } catch (error) {
      if (!isCartActionInProgress(error)) {
        logCartActionFailure(error, 'add-product');
        cartFeedback.showCartFeedback(
          cartActionMessage(error, locale),
          cartFeedbackKind(error),
        );
      }
    }
  };

  const title = selectedCategory
    ? isArabicName(selectedCategory.nameAr, selectedCategory.nameEn)
    : isArabicName('المنتجات', 'Products');
  const description = selectedCategory
    ? isArabicName(
        selectedCategory.descriptionAr ?? '',
        selectedCategory.descriptionEn ?? '',
      )
    : '';
  const appliedSortLabel = {
    newest: isArabicName('الأحدث', 'Newest'),
    relevance: isArabicName('الأكثر صلة', 'Most relevant'),
    price_asc: isArabicName('السعر الأقل أولاً', 'Price: low to high'),
    price_desc: isArabicName('السعر الأعلى أولاً', 'Price: high to low'),
    name_asc: isArabicName('الاسم أ–ي', 'Name: A–Z'),
  }[filters.applied.sortBy];
  const selectedFilterLabels = [
    selectedCategory
      ? isArabicName(selectedCategory.nameAr, selectedCategory.nameEn)
      : null,
    filters.applied.minPrice || filters.applied.maxPrice
      ? `${filters.applied.minPrice ? formatSypAmount(Number(filters.applied.minPrice), locale) : '0'}–${filters.applied.maxPrice ? formatSypAmount(Number(filters.applied.maxPrice), locale) : '∞'}`
      : null,
    filters.applied.weight !== null && filters.applied.weightUnit
      ? `${filters.applied.weight} ${
          filters.applied.weightUnit === 'g'
            ? isArabic ? 'جم' : 'g'
            : filters.applied.weightUnit === 'kg'
              ? isArabic ? 'كجم' : 'kg'
              : isArabic ? 'مل' : 'ml'
        }`
      : null,
    filters.applied.availability === 'all'
      ? isArabicName('كل حالات التوفر', 'All availability')
      : filters.applied.availability === 'unavailable'
        ? isArabicName('غير متوفر', 'Unavailable')
        : null,
    filters.applied.sortBy === 'newest' ? null : appliedSortLabel,
  ].filter((label): label is string => Boolean(label));

  const listHeader = (
    <View
      style={[
        styles.listHeader,
        { paddingTop: topInset, paddingHorizontal: 18 },
      ]}
    >
      <View
        style={[
          styles.headerRow,
        {
          flexDirection: isArabic ? 'row-reverse' : 'row',
          borderBottomColor: colors.border,
        },
        ]}
      >
        <View
          style={[
            styles.headerActions,
            { flexDirection: isArabic ? 'row-reverse' : 'row' },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isArabicName('رجوع', 'Go back')}
            onPress={goBack}
            style={[
              styles.headerIcon,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
            testID="product-listing-back"
          >
            <MaterialCommunityIcons
              name={isArabic ? 'arrow-right' : 'arrow-left'}
              size={19}
              color={colors.foreground}
            />
          </Pressable>
        </View>
        <View style={styles.titleBlock}>
          <Text
            numberOfLines={1}
            style={[
              styles.title,
              { color: colors.foreground, writingDirection: direction },
            ]}
          >
            {title}
          </Text>
          {description ? (
            <Text
              numberOfLines={1}
              style={[
                styles.subtitle,
                { color: colors.mutedForeground, writingDirection: direction },
              ]}
            >
              {description}
            </Text>
          ) : null}
        </View>
        <View style={styles.headerSpacer} />
      </View>

      <View
        style={[
          styles.searchControls,
          { flexDirection: isArabic ? 'row-reverse' : 'row' },
        ]}
      >
        <View
          style={[
            styles.searchBox,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              flexDirection: isArabic ? 'row-reverse' : 'row',
            },
          ]}
        >
          <MaterialCommunityIcons
            name="magnify"
            size={18}
            color={colors.mutedForeground}
          />
          <TextInput
            accessibilityLabel={isArabicName(
              'ابحث داخل هذا التصنيف',
              'Search this category',
            )}
            onChangeText={(value) => {
              setSearch(value);
              setActionNotice(null);
            }}
            placeholder={isArabicName(
              'ابحث داخل هذا التصنيف…',
              'Search this category…',
            )}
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
            testID="product-listing-search"
            value={search}
          />
          {search.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={isArabicName(
                'مسح البحث',
                'Clear search',
              )}
              onPress={() => {
                setSearch('');
                setDebouncedSearch('');
                Keyboard.dismiss();
              }}
              testID="product-listing-search-clear"
            >
              <MaterialCommunityIcons
                name="close-circle"
                size={18}
                color={colors.mutedForeground}
              />
            </Pressable>
          ) : null}
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={openFilters}
          style={[
            styles.filterButton,
            {
              backgroundColor: colors.secondary,
              borderColor: colors.primary,
            },
          ]}
          testID="product-listing-open-filters"
        >
          <Text
            style={[
              styles.filterLabel,
              { color: colors.foreground, writingDirection: direction },
            ]}
          >
            {isArabicName('تصفية', 'Filter')}
          </Text>
          <MaterialCommunityIcons
            name="tune-variant"
            size={17}
            color={colors.foreground}
          />
        </Pressable>
      </View>

      <View
        style={[
          styles.summaryRow,
          { flexDirection: isArabic ? 'row-reverse' : 'row' },
        ]}
      >
        <Text
          style={[
            styles.countLabel,
            { color: colors.mutedForeground, writingDirection: direction },
          ]}
          testID="product-listing-count"
        >
          {productsQuery.data
            ? isArabicName(
                `${productsQuery.data.totalCount} منتج`,
                `${productsQuery.data.totalCount} ${
                  productsQuery.data.totalCount === 1 ? 'product' : 'products'
                }`,
              )
            : isArabicName('جارٍ تحميل المنتجات…', 'Loading products…')}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={openFilters}
          style={[
            styles.sortButton,
            { flexDirection: isArabic ? 'row-reverse' : 'row' },
          ]}
          testID="product-listing-sort"
        >
          <MaterialCommunityIcons
            name="sort-variant"
            size={15}
            color={colors.foreground}
          />
          <Text
            style={[
              styles.sortLabel,
              { color: colors.foreground, writingDirection: direction },
            ]}
          >
            {appliedSortLabel}
          </Text>
        </Pressable>
      </View>

      {selectedFilterLabels.length > 0 ? (
        <View
          style={[
            styles.filterChips,
            { flexDirection: isArabic ? 'row-reverse' : 'row' },
          ]}
        >
          {selectedFilterLabels.map((label) => (
            <View
              key={label}
              style={[
                styles.filterChip,
                { backgroundColor: colors.secondary, borderColor: colors.border },
              ]}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.filterChipLabel,
                  { color: colors.foreground, writingDirection: direction },
                ]}
              >
                {label}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {actionNotice ? (
        <View
          accessibilityRole="alert"
          style={[
            styles.notice,
            { backgroundColor: colors.secondary, borderColor: colors.border },
          ]}
          testID="product-listing-action-notice"
        >
          <Text
            style={[
              styles.noticeText,
              { color: colors.foreground, writingDirection: direction },
            ]}
          >
            {actionNotice}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isArabicName('إغلاق', 'Dismiss')}
            onPress={() => setActionNotice(null)}
          >
            <MaterialCommunityIcons
              name="close"
              size={17}
              color={colors.foreground}
            />
          </Pressable>
        </View>
      ) : null}
    </View>
  );

  const emptyMessage = productsQuery.isLoading || !activePageState
    ? isArabicName('جارٍ تحميل المنتجات…', 'Loading products…')
    : productsQuery.isError
      ? isArabicName(
          'تعذر تحميل المنتجات. أعد المحاولة.',
          'Could not load products. Please retry.',
        )
      : isArabicName(
          'لا توجد منتجات مطابقة لهذه الفلاتر.',
          'No products match these filters.',
        );

  const listFooter = () => {
    if (productsQuery.isError && visibleProducts.length > 0) {
      return (
        <Pressable
          accessibilityRole="button"
          onPress={() => void productsQuery.refetch()}
          style={[
            styles.loadMoreButton,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
          testID="product-listing-retry-more"
        >
          <Text
            style={[
              styles.loadMoreLabel,
              { color: colors.foreground, writingDirection: direction },
            ]}
          >
            {isArabicName('تعذر تحميل المزيد · أعد المحاولة', 'Retry loading more')}
          </Text>
        </Pressable>
      );
    }
    if (productsQuery.isFetching && visibleProducts.length > 0) {
      return (
        <Text
          style={[
            styles.footerStatus,
            { color: colors.mutedForeground, writingDirection: direction },
          ]}
        >
          {isArabicName('جارٍ تحميل المزيد…', 'Loading more…')}
        </Text>
      );
    }
    if (!lastPage?.hasMore) return <View style={styles.footerSpacer} />;
    return (
      <Pressable
        accessibilityRole="button"
        disabled={productsQuery.isFetching}
        onPress={loadMore}
        style={[
          styles.loadMoreButton,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
        testID="product-listing-load-more"
      >
        <Text
          style={[
            styles.loadMoreLabel,
            { color: colors.foreground, writingDirection: direction },
          ]}
        >
          {isArabicName('تحميل المزيد من المنتجات', 'Load more products')}
        </Text>
      </Pressable>
    );
  };

  return (
    <KeyboardAvoidingView
      behavior="padding"
      keyboardVerticalOffset={0}
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <StatusBar hidden />
      <HoneycombBackground />
      <FlatList
        columnWrapperStyle={[
          styles.productRow,
          { flexDirection: isArabic ? 'row-reverse' : 'row' },
        ]}
        contentContainerStyle={styles.listContent}
        data={visibleProducts}
        extraData={hasApprovedProfessionalAccess}
        keyExtractor={(product) => product.id}
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <MaterialCommunityIcons
              name={productsQuery.isError ? 'cloud-alert-outline' : 'hexagon-outline'}
              size={32}
              color={colors.mutedForeground}
            />
            <Text
              style={[
                styles.emptyLabel,
                { color: colors.mutedForeground, writingDirection: direction },
              ]}
            >
              {emptyMessage}
            </Text>
            {productsQuery.isError ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => void productsQuery.refetch()}
                style={[
                  styles.retryButton,
                  { backgroundColor: colors.foreground },
                ]}
                testID="product-listing-retry"
              >
                <Text
                  style={[
                    styles.retryLabel,
                    { color: colors.card, writingDirection: direction },
                  ]}
                >
                  {isArabicName('إعادة المحاولة', 'Try again')}
                </Text>
              </Pressable>
            ) : null}
          </View>
        }
        ListFooterComponent={listFooter}
        ListHeaderComponent={listHeader}
        numColumns={2}
        renderItem={({ item, index }) => (
          <Reveal index={index < 8 ? index : index % 2} style={styles.productCell}>
            <HoneyProductCard
              locale={locale}
              onAddToCart={() => void addToCart(item)}
              onOpen={() => openProduct(item)}
              product={item}
              cartPending={cart.pendingProductIds.includes(item.id)}
              professionalAccess={hasApprovedProfessionalAccess}
            />
          </Reveal>
        )}
        scrollEnabled={visibleProducts.length > 0 || productsQuery.isLoading}
        showsVerticalScrollIndicator={false}
        testID="product-listing-grid"
      />
      <CartActionToast
        feedback={cartFeedback.feedback}
        locale={locale}
        onDismiss={cartFeedback.clearCartFeedback}
      />

      <GuestBottomNavigation
        activeTab="categories"
        bottomInset={bottomInset}
        locale={locale}
        onNavigate={(tab) => {
          if (tab === 'home') {
            router.replace({
              pathname: '/home',
              params: { lang: locale },
            });
          } else if (tab === 'categories') {
            openCategories();
          } else if (tab === 'cart') {
            router.push({
              pathname: '/cart',
              params: { lang: locale },
            });
          } else {
            router.push({
              pathname: '/login',
              params: { lang: locale },
            });
          }
        }}
      />

      <Modal
        animationType="slide"
        onRequestClose={closeFilters}
        presentationStyle="fullScreen"
        visible={filters.isOpen}
      >
        <CatalogFiltersView
          categories={categories}
          draft={filters.draft}
          isLoadingOptions={
            categoriesQuery.isLoading || filterOptionsQuery.isLoading
          }
          locale={locale}
          onApply={applyFilters}
          onChange={filters.changeDraft}
          onClose={closeFilters}
          onReset={filters.resetDraft}
          optionsError={
            categoriesQuery.isError || filterOptionsQuery.isError
              ? isArabicName(
                  'تعذر تحميل خيارات التصفية. أعد المحاولة.',
                  'Filter options could not load. Please retry.',
                )
              : null
          }
          packageSizes={filterOptionsQuery.data?.packageSizes ?? []}
          priceRange={filterOptionsQuery.data?.priceRange ?? null}
          query={debouncedSearch}
          selectedFilterCount={filters.selectedFilterCount}
          validationError={filters.validationError}
        />
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  listContent: {
    flexGrow: 1,
    paddingBottom: 12,
  },
  listHeader: {
    paddingBottom: 8,
  },
  headerRow: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: 12,
  },
  headerActions: {
    width: 42,
    alignItems: 'center',
  },
  headerIcon: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 18,
  },
  headerSpacer: {
    width: 42,
  },
  titleBlock: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 5,
  },
  title: {
    maxWidth: '100%',
    fontFamily: 'ElMessiri_700Bold',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  subtitle: {
    maxWidth: '100%',
    fontFamily: 'Cairo_400Regular',
    fontSize: 9,
    lineHeight: 13,
    textAlign: 'center',
  },
  searchControls: {
    alignItems: 'center',
    gap: 7,
  },
  searchBox: {
    flex: 1,
    minWidth: 0,
    minHeight: 40,
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    height: 38,
    fontFamily: 'Cairo_400Regular',
    fontSize: 10,
    paddingVertical: 0,
  },
  filterButton: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 10,
  },
  filterLabel: {
    fontFamily: 'Cairo_500Medium',
    fontSize: 10,
  },
  summaryRow: {
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  countLabel: {
    flex: 1,
    fontFamily: 'Cairo_400Regular',
    fontSize: 9,
  },
  sortButton: {
    alignItems: 'center',
    gap: 4,
    paddingVertical: 5,
    paddingHorizontal: 4,
  },
  sortLabel: {
    fontFamily: 'Cairo_500Medium',
    fontSize: 9,
  },
  filterChips: {
    flexWrap: 'wrap',
    gap: 5,
    marginBottom: 3,
  },
  filterChip: {
    maxWidth: '70%',
    minHeight: 22,
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 11,
    paddingHorizontal: 8,
  },
  filterChipLabel: {
    fontFamily: 'Cairo_500Medium',
    fontSize: 8,
  },
  notice: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 8,
  },
  noticeText: {
    flex: 1,
    fontFamily: 'Cairo_400Regular',
    fontSize: 9,
    lineHeight: 14,
  },
  // Keeps a single last product at half width instead of stretching it.
  productCell: { flex: 1, minWidth: 0, maxWidth: '48.5%' },
  productRow: {
    gap: 10,
    paddingHorizontal: 18,
    marginBottom: 10,
  },
  emptyState: {
    minHeight: 250,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 24,
  },
  emptyLabel: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 12,
    lineHeight: 19,
    textAlign: 'center',
  },
  retryButton: {
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    paddingHorizontal: 16,
  },
  retryLabel: {
    fontFamily: 'Cairo_600SemiBold',
    fontSize: 10,
  },
  loadMoreButton: {
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 9,
    marginHorizontal: 18,
    marginTop: 2,
  },
  loadMoreLabel: {
    fontFamily: 'Cairo_500Medium',
    fontSize: 10,
  },
  footerStatus: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 10,
    textAlign: 'center',
    paddingVertical: 14,
  },
  footerSpacer: {
    height: 8,
  },
});
