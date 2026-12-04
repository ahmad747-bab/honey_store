import { useEffect, useMemo, useState } from 'react';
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
import { HoneyProductCard } from '@/components/HoneyProductCard';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { useAuth } from '@/providers/AuthProvider';

type Locale = 'ar' | 'en';
type Availability = 'available' | 'all';
type CatalogSort = 'catalog' | 'popular';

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
  const locale: Locale = lang === 'en' ? 'en' : 'ar';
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
  const [categoryOverride, setCategoryOverride] = useState<
    string | null | undefined
  >(undefined);
  const selectedCategorySlug =
    categoryOverride === undefined ? initialCategorySlug : categoryOverride;
  const selectedCategory =
    categories.find((category) => category.slug === selectedCategorySlug) ??
    null;
  const categoryReady =
    !categoryId ||
    Boolean(categorySlug) ||
    categories.some((category) => category.id === categoryId);

  const initialSearch = typeof q === 'string' ? q : '';
  const [search, setSearch] = useState(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearch);
  const [availability, setAvailability] = useState<Availability>('available');
  const [sortBy, setSortBy] = useState<CatalogSort>('popular');
  const [filtersVisible, setFiltersVisible] = useState(
    openFiltersParam === 'true',
  );
  const [draftCategorySlug, setDraftCategorySlug] = useState<string | null>(
    null,
  );
  const [draftAvailability, setDraftAvailability] =
    useState<Availability>('available');
  const [draftSortBy, setDraftSortBy] = useState<CatalogSort>('popular');
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [pageState, setPageState] = useState<CatalogPageState>({
    filterKey: '',
    cursor: undefined,
    pages: [],
  });

  const isArabicName = (ar: string, en: string) => (isArabic ? ar : en);
  const pageFilterKey = JSON.stringify([
    debouncedSearch,
    selectedCategorySlug,
    availability,
    sortBy,
  ]);
  const activePageState =
    pageState.filterKey === pageFilterKey ? pageState : null;
  const cursor = activePageState?.cursor;
  const productsQuery = useListProducts(
    {
      q: debouncedSearch || undefined,
      category: selectedCategorySlug ?? undefined,
      availability,
      featuredOnly: false,
      sortBy,
      limit: pageSize,
      cursor,
    },
    {
      query: {
        enabled: categoryReady,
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

  const closeFilters = () => setFiltersVisible(false);

  const openFilters = () => {
    setDraftCategorySlug(selectedCategorySlug);
    setDraftAvailability(availability);
    setDraftSortBy(sortBy);
    setFiltersVisible(true);
  };

  const applyFilters = () => {
    setCategoryOverride(draftCategorySlug);
    setAvailability(draftAvailability);
    setSortBy(draftSortBy);
    setActionNotice(null);
    closeFilters();
  };

  const resetFilters = () => {
    setCategoryOverride(undefined);
    setAvailability('available');
    setSortBy('popular');
    setDraftCategorySlug(initialCategorySlug);
    setDraftAvailability('available');
    setDraftSortBy('popular');
    closeFilters();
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

  const addToCart = () => {
    setActionNotice(
      isArabicName(
        'لم تُفعّل السلة بعد. لن يُضاف المنتج أو يُنشأ طلب.',
        'Cart is not available yet. No item or order was created.',
      ),
    );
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
  const selectedFilterLabels =
    availability === 'all'
      ? [isArabicName('كل حالات التوفر', 'All availability')]
      : [];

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
                `${productsQuery.data.totalCount} منتج متوفر`,
                `${productsQuery.data.totalCount} available ${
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
            {sortBy === 'popular'
              ? isArabicName('الأكثر طلبًا', 'Most popular')
              : isArabicName('ترتيب المتجر', 'Store order')}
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
        renderItem={({ item }) => (
          <HoneyProductCard
            locale={locale}
            onAddToCart={addToCart}
            onOpen={() => openProduct(item)}
            product={item}
            professionalAccess={hasApprovedProfessionalAccess}
          />
        )}
        scrollEnabled={visibleProducts.length > 0 || productsQuery.isLoading}
        showsVerticalScrollIndicator={false}
        testID="product-listing-grid"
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
        transparent
        visible={filtersVisible}
      >
        <View style={styles.modalRoot}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isArabicName('إغلاق عوامل التصفية', 'Close filters')}
            onPress={closeFilters}
            style={[
              StyleSheet.absoluteFill,
              styles.modalScrim,
              { backgroundColor: colors.background },
            ]}
          />
          <View
            style={[
              styles.filterSheet,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                paddingBottom: Math.max(bottomInset, 18),
              },
            ]}
          >
            <View
              style={[
                styles.sheetHeader,
                { flexDirection: isArabic ? 'row-reverse' : 'row' },
              ]}
            >
              <Text
                style={[
                  styles.sheetTitle,
                  { color: colors.foreground, writingDirection: direction },
                ]}
              >
                {isArabicName('تصفية وترتيب', 'Filter and sort')}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={closeFilters}
                style={styles.sheetClose}
                testID="product-listing-close-filters"
              >
                <MaterialCommunityIcons
                  name="close"
                  size={21}
                  color={colors.foreground}
                />
              </Pressable>
            </View>

            <Text
              style={[
                styles.sheetSectionTitle,
                { color: colors.foreground, writingDirection: direction },
              ]}
            >
              {isArabicName('التصنيف', 'Category')}
            </Text>
            <View
              style={[
                styles.optionWrap,
                { flexDirection: isArabic ? 'row-reverse' : 'row' },
              ]}
            >
              {[
                { slug: null, label: isArabicName('كل التصنيفات', 'All categories') },
                ...categories.map((category) => ({
                  slug: category.slug,
                  label: isArabicName(category.nameAr, category.nameEn),
                })),
              ].map((option) => {
                const selected = draftCategorySlug === option.slug;
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    key={option.slug ?? 'all'}
                    onPress={() => setDraftCategorySlug(option.slug)}
                    style={[
                      styles.optionChip,
                      {
                        backgroundColor: selected
                          ? colors.secondary
                          : colors.background,
                        borderColor: selected ? colors.primary : colors.border,
                      },
                    ]}
                    testID={`product-listing-filter-category-${option.slug ?? 'all'}`}
                  >
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.optionLabel,
                        { color: colors.foreground, writingDirection: direction },
                      ]}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text
              style={[
                styles.sheetSectionTitle,
                { color: colors.foreground, writingDirection: direction },
              ]}
            >
              {isArabicName('التوفر', 'Availability')}
            </Text>
            <View
              style={[
                styles.optionWrap,
                { flexDirection: isArabic ? 'row-reverse' : 'row' },
              ]}
            >
              {[
                {
                  value: 'available' as const,
                  label: isArabicName('المتوفر فقط', 'Available only'),
                },
                {
                  value: 'all' as const,
                  label: isArabicName('كل المنتجات المنشورة', 'All published'),
                },
              ].map((option) => {
                const selected = draftAvailability === option.value;
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    key={option.value}
                    onPress={() => setDraftAvailability(option.value)}
                    style={[
                      styles.optionChip,
                      {
                        backgroundColor: selected
                          ? colors.secondary
                          : colors.background,
                        borderColor: selected ? colors.primary : colors.border,
                      },
                    ]}
                    testID={`product-listing-filter-availability-${option.value}`}
                  >
                    <Text
                      style={[
                        styles.optionLabel,
                        { color: colors.foreground, writingDirection: direction },
                      ]}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text
              style={[
                styles.sheetSectionTitle,
                { color: colors.foreground, writingDirection: direction },
              ]}
            >
              {isArabicName('الترتيب', 'Sort order')}
            </Text>
            <View
              style={[
                styles.optionWrap,
                { flexDirection: isArabic ? 'row-reverse' : 'row' },
              ]}
            >
              {[
                {
                  value: 'popular' as const,
                  label: isArabicName('الأكثر طلبًا', 'Most popular'),
                },
                {
                  value: 'catalog' as const,
                  label: isArabicName('ترتيب المتجر', 'Store order'),
                },
              ].map((option) => {
                const selected = draftSortBy === option.value;
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    key={option.value}
                    onPress={() => setDraftSortBy(option.value)}
                    style={[
                      styles.optionChip,
                      {
                        backgroundColor: selected
                          ? colors.secondary
                          : colors.background,
                        borderColor: selected ? colors.primary : colors.border,
                      },
                    ]}
                    testID={`product-listing-sort-${option.value}`}
                  >
                    <Text
                      style={[
                        styles.optionLabel,
                        { color: colors.foreground, writingDirection: direction },
                      ]}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View
              style={[
                styles.sheetActions,
                { flexDirection: isArabic ? 'row-reverse' : 'row' },
              ]}
            >
              <Pressable
                accessibilityRole="button"
                onPress={resetFilters}
                style={[
                  styles.resetButton,
                  { borderColor: colors.border, backgroundColor: colors.background },
                ]}
                testID="product-listing-reset-filters"
              >
                <Text
                  style={[
                    styles.resetLabel,
                    { color: colors.foreground, writingDirection: direction },
                  ]}
                >
                  {isArabicName('إعادة ضبط', 'Reset')}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={applyFilters}
                style={[styles.applyButton, { backgroundColor: colors.foreground }]}
                testID="product-listing-apply-filters"
              >
                <Text
                  style={[
                    styles.applyLabel,
                    { color: colors.card, writingDirection: direction },
                  ]}
                >
                  {isArabicName('عرض المنتجات', 'Show products')}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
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
    fontFamily: 'Inter_700Bold',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  subtitle: {
    maxWidth: '100%',
    fontFamily: 'Inter_400Regular',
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
    fontFamily: 'Inter_400Regular',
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
    fontFamily: 'Inter_500Medium',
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
    fontFamily: 'Inter_400Regular',
    fontSize: 9,
  },
  sortButton: {
    alignItems: 'center',
    gap: 4,
    paddingVertical: 5,
    paddingHorizontal: 4,
  },
  sortLabel: {
    fontFamily: 'Inter_500Medium',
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
    fontFamily: 'Inter_500Medium',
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
    fontFamily: 'Inter_400Regular',
    fontSize: 9,
    lineHeight: 14,
  },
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
    fontFamily: 'Inter_400Regular',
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
    fontFamily: 'Inter_600SemiBold',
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
    fontFamily: 'Inter_500Medium',
    fontSize: 10,
  },
  footerStatus: {
    fontFamily: 'Inter_400Regular',
    fontSize: 10,
    textAlign: 'center',
    paddingVertical: 14,
  },
  footerSpacer: {
    height: 8,
  },
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalScrim: {
    opacity: 0.45,
  },
  filterSheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 18,
    paddingTop: 14,
  },
  sheetHeader: {
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  sheetTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 17,
  },
  sheetClose: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetSectionTitle: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 12,
    marginTop: 9,
    marginBottom: 7,
  },
  optionWrap: {
    flexWrap: 'wrap',
    gap: 7,
  },
  optionChip: {
    minHeight: 32,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 11,
  },
  optionLabel: {
    fontFamily: 'Inter_400Regular',
    fontSize: 10,
  },
  sheetActions: {
    gap: 9,
    marginTop: 20,
  },
  resetButton: {
    minHeight: 42,
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 13,
  },
  resetLabel: {
    fontFamily: 'Inter_500Medium',
    fontSize: 11,
  },
  applyButton: {
    minHeight: 42,
    flex: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
  },
  applyLabel: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 11,
  },
});
