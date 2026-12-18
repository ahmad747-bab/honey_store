import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';
import {
  getGetWishlistQueryKey,
  getListRecentSearchesQueryKey,
  useAddWishlistItem,
  useClearRecentSearches,
  useGetCurrentUser,
  useGetProductFilterOptions,
  useGetWishlist,
  useListProductCategories,
  useListProducts,
  useListRecentSearches,
  useRemoveRecentSearch,
  useRemoveWishlistItem,
  useSaveRecentSearch,
} from '@workspace/api-client-react';
import type { CatalogProduct, ProductCategory } from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Modal } from 'react-native';
import CatalogFiltersView from '@/components/CatalogFiltersView';
import { SearchScreenView, type RecentSearchItem } from '@/components/SearchScreenView';
import { CartActionToast, useCartFeedback } from '@/components/CartActionToast';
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

const guestRecentSearchesKey = 'honeyflow.search.recent.v1';
const historyLimit = 10;
const pageSize = 20;

type SearchPage = {
  cursor: string | null;
  items: CatalogProduct[];
  nextCursor: string | null;
  hasMore: boolean;
  totalCount: number;
};

type SearchPageState = {
  filterKey: string;
  cursor: string | undefined;
  pages: SearchPage[];
};

function cleanSearchTerm(value: string): string {
  return value
    .normalize('NFKC')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/gu, ' ')
    .trim();
}

function searchTermKey(value: string): string {
  return cleanSearchTerm(value).toLowerCase();
}

function readGuestSearches(raw: string | null): string[] {
  if (!raw) return [];
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) {
    throw new Error('Stored guest search history is not a list.');
  }
  const seen = new Set<string>();
  const terms: string[] = [];
  for (const value of parsed) {
    if (typeof value !== 'string') continue;
    const term = cleanSearchTerm(value);
    const key = searchTermKey(term);
    if (term.length < 2 || seen.has(key)) continue;
    seen.add(key);
    terms.push(term);
    if (terms.length >= historyLimit) break;
  }
  return terms;
}

export default function SearchScreen() {
  const {
    lang,
    q,
    categorySlug: routedCategorySlug,
  } = useLocalSearchParams<{
    lang?: string;
    q?: string;
    categorySlug?: string;
  }>();
  const { locale } = useAppPreferences();
  const isArabic = locale === 'ar';
  const copy = isArabic
    ? {
        tooShort: 'أدخل حرفين على الأقل للبحث.',
        categoriesError: 'تعذر تحميل التصنيفات، ويمكنك البحث مباشرة.',
        filtersError: 'تعذر تحميل خيارات التصفية. أعد المحاولة.',
        historyError: 'تعذر تحديث عمليات البحث الأخيرة.',
        guestHistoryError: 'تعذر حفظ عمليات البحث على هذا الجهاز.',
        searchError: 'تعذر تحميل نتائج البحث. حاول مرة أخرى.',
        wishlistError: 'تعذر تحديث المفضلة.',
      }
    : {
        tooShort: 'Enter at least two characters to search.',
        categoriesError: 'Categories could not load; you can still search.',
        filtersError: 'Filter options could not load. Please retry.',
        historyError: 'Recent searches could not be updated.',
        guestHistoryError: 'Recent searches could not be saved on this device.',
        searchError: 'Search results could not be loaded. Try again.',
        wishlistError: 'Your wishlist could not be updated.',
      };
  const { accessToken, isSessionReady, saveSession } = useAuth();
  const cart = useCart();
  const { addProduct: addCartProduct } = cart;
  const cartFeedback = useCartFeedback();
  const queryClient = useQueryClient();
  const initialQuery = typeof q === 'string' ? cleanSearchTerm(q) : '';
  const [query, setQuery] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const normalizedQuery = cleanSearchTerm(query);
  const filters = useCatalogFilters({
    query: normalizedQuery,
    initialCategory:
      typeof routedCategorySlug === 'string' ? routedCategorySlug : null,
    locale,
  });
  const selectedCategorySlug = filters.applied.category;
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [guestRecentTerms, setGuestRecentTerms] = useState<string[]>([]);
  const [guestHistoryReady, setGuestHistoryReady] = useState(false);
  const [pendingHistoryQuery, setPendingHistoryQuery] = useState<string | null>(
    null,
  );
  const [pendingWishlistProductId, setPendingWishlistProductId] = useState<
    string | null
  >(null);
  const [pageState, setPageState] = useState<SearchPageState>({
    filterKey: '',
    cursor: undefined,
    pages: [],
  });
  const recordedInitialQuery = useRef<string | null>(null);

  const categoriesQuery = useListProductCategories({
    query: { staleTime: 60_000, retry: 1 },
  });
  const categories: ProductCategory[] = categoriesQuery.data?.items ?? [];
  const filterOptionsCategory = filters.isOpen
    ? filters.draft.category
    : selectedCategorySlug;
  const filterOptionsQuery = useGetProductFilterOptions(
    {
      q: debouncedQuery.length >= 2 ? debouncedQuery : undefined,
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
  const currentUserQuery = useGetCurrentUser({
    query: {
      enabled: isSessionReady && Boolean(accessToken),
      retry: false,
    },
  });
  const recentSearchesQuery = useListRecentSearches({
    query: {
      enabled: isSessionReady && Boolean(accessToken),
      staleTime: 0,
      retry: false,
    },
  });
  const wishlistQuery = useGetWishlist({
    query: {
      enabled: isSessionReady && Boolean(accessToken),
      staleTime: 30_000,
      retry: false,
    },
  });

  const saveRecentMutation = useSaveRecentSearch();
  const clearRecentMutation = useClearRecentSearches();
  const removeRecentMutation = useRemoveRecentSearch();
  const addWishlistMutation = useAddWishlistItem();
  const removeWishlistMutation = useRemoveWishlistItem();

  const searchEnabled = normalizedQuery.length >= 2;
  const isDebouncing = searchEnabled && normalizedQuery !== debouncedQuery;

  useEffect(() => {
    if (!searchEnabled) {
      setDebouncedQuery('');
      return;
    }
    const timeout = setTimeout(() => setDebouncedQuery(normalizedQuery), 275);
    return () => clearTimeout(timeout);
  }, [normalizedQuery, searchEnabled]);

  useEffect(() => {
    if (!isSessionReady || accessToken) return;
    let mounted = true;
    AsyncStorage.getItem(guestRecentSearchesKey)
      .then((stored) => {
        if (mounted) setGuestRecentTerms(readGuestSearches(stored));
      })
      .catch(() => {
        if (mounted) {
          setActionNotice(copy.guestHistoryError);
          setGuestRecentTerms([]);
        }
      })
      .finally(() => {
        if (mounted) setGuestHistoryReady(true);
      });
    return () => {
      mounted = false;
    };
  }, [accessToken, copy.guestHistoryError, isSessionReady]);

  const persistGuestTerms = useCallback(
    async (terms: string[]) => {
      setGuestRecentTerms(terms);
      await AsyncStorage.setItem(guestRecentSearchesKey, JSON.stringify(terms));
    },
    [],
  );

  const recordSearchTerm = useCallback(
    (rawTerm: string) => {
      const term = cleanSearchTerm(rawTerm);
      if (term.length < 2) return;
      if (!isSessionReady || (!accessToken && !guestHistoryReady)) {
        setPendingHistoryQuery(term);
        return;
      }
      setActionNotice(null);
      if (accessToken) {
        saveRecentMutation.mutate(
          { data: { query: term } },
          {
            onSuccess: () => {
              void queryClient.invalidateQueries({
                queryKey: getListRecentSearchesQueryKey(),
              });
            },
            onError: () => setActionNotice(copy.historyError),
          },
        );
        return;
      }
      const key = searchTermKey(term);
      const nextTerms = [
        term,
        ...guestRecentTerms.filter((item) => searchTermKey(item) !== key),
      ].slice(0, historyLimit);
      void persistGuestTerms(nextTerms).catch(() =>
        setActionNotice(copy.guestHistoryError),
      );
    },
    [
      accessToken,
      copy.guestHistoryError,
      copy.historyError,
      guestHistoryReady,
      guestRecentTerms,
      isSessionReady,
      persistGuestTerms,
      queryClient,
      saveRecentMutation,
    ],
  );

  useEffect(() => {
    if (!isSessionReady || !pendingHistoryQuery) return;
    if (accessToken || guestHistoryReady) {
      const pending = pendingHistoryQuery;
      setPendingHistoryQuery(null);
      recordSearchTerm(pending);
    }
  }, [
    accessToken,
    guestHistoryReady,
    isSessionReady,
    pendingHistoryQuery,
    recordSearchTerm,
  ]);

  useEffect(() => {
    if (
      !initialQuery ||
      initialQuery.length < 2 ||
      !isSessionReady ||
      recordedInitialQuery.current === initialQuery
    ) {
      return;
    }
    recordedInitialQuery.current = initialQuery;
    recordSearchTerm(initialQuery);
  }, [initialQuery, isSessionReady, recordSearchTerm]);

  useEffect(() => {
    const error = currentUserQuery.error as { status?: number } | null;
    if (error?.status === 401) {
      void saveSession(null);
      queryClient.clear();
    }
  }, [currentUserQuery.error, queryClient, saveSession]);

  const pageFilterKey = JSON.stringify([
    locale,
    searchEnabled ? debouncedQuery : '',
    filters.appliedParams,
  ]);
  const activePageState =
    pageState.filterKey === pageFilterKey ? pageState : null;
  const cursor = activePageState?.cursor;
  const productsQuery = useListProducts(
    {
      q: searchEnabled ? debouncedQuery || undefined : undefined,
      ...filters.appliedParams,
      locale,
      limit: pageSize,
      cursor,
    },
    {
      query: {
        enabled: searchEnabled && !isDebouncing,
        staleTime: 30_000,
        retry: 1,
        refetchOnWindowFocus: false,
      },
    },
  );

  useEffect(() => {
    if (!productsQuery.data || isDebouncing) return;
    const pageCursor = cursor ?? null;
    const snapshot: SearchPage = {
      cursor: pageCursor,
      items: productsQuery.data.items,
      nextCursor: productsQuery.data.nextCursor,
      hasMore: productsQuery.data.hasMore,
      totalCount: productsQuery.data.totalCount,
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
  }, [cursor, isDebouncing, pageFilterKey, productsQuery.data]);

  const cachedPages = activePageState?.pages ?? [];
  const currentProducts =
    cachedPages.length > 0
      ? cachedPages.flatMap((page) => page.items)
      : cursor === undefined
        ? (productsQuery.data?.items ?? [])
        : [];
  const currentLastPage = cachedPages.at(-1);
  const resultCount =
    activePageState?.pages[0]?.totalCount ??
    productsQuery.data?.totalCount ??
    null;
  const hasMore =
    currentLastPage?.hasMore ?? productsQuery.data?.hasMore ?? false;
  const nextCursor =
    currentLastPage?.nextCursor ?? productsQuery.data?.nextCursor ?? null;
  const isLoading = searchEnabled && (isDebouncing || productsQuery.isLoading);
  const searchError =
    searchEnabled && !isDebouncing && productsQuery.isError
      ? copy.searchError
      : null;

  const visibleCategories = useMemo(() => {
    const term = searchTermKey(query);
    const matching = !term
      ? categories
      : categories.filter((category) =>
          [category.nameAr, category.nameEn].some((name) =>
            searchTermKey(name).includes(term),
          ),
        );
    return matching.slice(0, 6);
  }, [categories, query]);

  const apiRecentItems: RecentSearchItem[] =
    recentSearchesQuery.data?.items.map((item) => ({
      id: item.id,
      term: item.query,
    })) ?? [];
  const guestRecentItems: RecentSearchItem[] = guestRecentTerms.map((term) => ({
    id: `guest-${searchTermKey(term)}`,
    term,
  }));
  const recentSearchItems = accessToken ? apiRecentItems : guestRecentItems;
  const wishlistedProductIds =
    wishlistQuery.data?.productIds ?? [];

  const submitSearch = useCallback(
    (rawTerm: string) => {
      const term = cleanSearchTerm(rawTerm);
      if (term.length < 2) {
        setActionNotice(copy.tooShort);
        return;
      }
      setActionNotice(null);
      filters.updateApplied({ category: null });
      setQuery(term);
      setDebouncedQuery(term);
      recordSearchTerm(term);
      Keyboard.dismiss();
    },
    [copy.tooShort, filters.updateApplied, recordSearchTerm],
  );

  const clearSearch = useCallback(() => {
    setQuery('');
    setDebouncedQuery('');
    filters.updateApplied({ category: null });
    setActionNotice(null);
  }, [filters.updateApplied]);

  const selectCategory = useCallback(
    (category: ProductCategory) => {
      const localized =
        (isArabic ? category.nameAr : category.nameEn).trim() ||
        (isArabic ? category.nameEn : category.nameAr).trim();
      if (localized.length < 2) return;
      filters.updateApplied({ category: category.slug });
      setQuery(localized);
      setDebouncedQuery(cleanSearchTerm(localized));
      setActionNotice(null);
      recordSearchTerm(localized);
      Keyboard.dismiss();
    },
    [filters.updateApplied, isArabic, recordSearchTerm],
  );

  const removeRecentSearch = useCallback(
    (item: RecentSearchItem) => {
      setActionNotice(null);
      if (accessToken) {
        removeRecentMutation.mutate(
          { id: item.id },
          {
            onSuccess: () => {
              void queryClient.invalidateQueries({
                queryKey: getListRecentSearchesQueryKey(),
              });
            },
            onError: () => setActionNotice(copy.historyError),
          },
        );
        return;
      }
      const nextTerms = guestRecentTerms.filter(
        (term) => searchTermKey(term) !== searchTermKey(item.term),
      );
      void persistGuestTerms(nextTerms).catch(() =>
        setActionNotice(copy.guestHistoryError),
      );
    },
    [
      accessToken,
      copy.guestHistoryError,
      copy.historyError,
      guestRecentTerms,
      persistGuestTerms,
      queryClient,
      removeRecentMutation,
    ],
  );

  const clearRecentSearches = useCallback(() => {
    setActionNotice(null);
    if (accessToken) {
      clearRecentMutation.mutate(undefined, {
        onSuccess: () => {
          void queryClient.invalidateQueries({
            queryKey: getListRecentSearchesQueryKey(),
          });
        },
        onError: () => setActionNotice(copy.historyError),
      });
      return;
    }
    void AsyncStorage.removeItem(guestRecentSearchesKey)
      .then(() => setGuestRecentTerms([]))
      .catch(() => setActionNotice(copy.guestHistoryError));
  }, [
    accessToken,
    clearRecentMutation,
    copy.guestHistoryError,
    copy.historyError,
    queryClient,
  ]);

  const openLogin = useCallback(() => {
    router.push({ pathname: '/login', params: { lang: locale } });
  }, [locale]);

  const addToCart = useCallback(
    async (product: CatalogProduct) => {
      try {
        const action = await addCartProduct(product.id, 1);
        cartFeedback.showCartFeedback(
          cartAddSuccessMessage(action, locale),
          'success',
        );
      } catch (error) {
        if (!isCartActionInProgress(error)) {
          logCartActionFailure(error, 'add-product');
          cartFeedback.showCartFeedback(
            cartActionMessage(error, locale),
            cartFeedbackKind(error),
          );
        }
      }
    },
    [addCartProduct, cartFeedback, locale],
  );

  const toggleFavorite = useCallback(
    (product: CatalogProduct) => {
      if (!accessToken) {
        openLogin();
        return;
      }
      setPendingWishlistProductId(product.id);
      const options = {
        onSuccess: () => {
          void queryClient.invalidateQueries({
            queryKey: getGetWishlistQueryKey(),
          });
        },
        onError: () => setActionNotice(copy.wishlistError),
        onSettled: () => setPendingWishlistProductId(null),
      };
      if (wishlistedProductIds.includes(product.id)) {
        removeWishlistMutation.mutate(
          { params: { productId: product.id } },
          options,
        );
      } else {
        addWishlistMutation.mutate(
          { data: { productId: product.id } },
          options,
        );
      }
    },
    [
      accessToken,
      addWishlistMutation,
      copy.wishlistError,
      openLogin,
      queryClient,
      removeWishlistMutation,
      wishlistedProductIds,
    ],
  );

  const openFilters = filters.open;

  const goBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace({ pathname: '/home', params: { lang: locale } });
  }, [locale]);

  const openProduct = useCallback(
    (product: CatalogProduct) => {
      if (searchEnabled) recordSearchTerm(query);
      router.push({
        pathname: '/home',
        params: {
          lang: locale,
          productSlug: product.slug,
          productId: product.id,
        },
      });
    },
    [locale, query, recordSearchTerm, searchEnabled],
  );

  const navigate = useCallback(
    (tab: 'home' | 'categories' | 'cart' | 'account') => {
      if (tab === 'home') {
        router.push({ pathname: '/home', params: { lang: locale } });
      } else if (tab === 'categories') {
        router.push({ pathname: '/categories', params: { lang: locale } });
      } else if (tab === 'cart') {
        router.push({ pathname: '/cart', params: { lang: locale } });
      } else {
        openLogin();
      }
    },
    [locale, openLogin],
  );

  return (
    <>
    <SearchScreenView
      statusNotice={
        actionNotice ??
        (recentSearchesQuery.isError
          ? copy.historyError
          : categoriesQuery.isError
            ? copy.categoriesError
            : null)
      }
      categories={visibleCategories}
      error={searchError}
      hasMore={searchEnabled && hasMore}
      isLoading={isLoading}
      isLoadingMore={
        searchEnabled && productsQuery.isFetching && Boolean(cursor)
      }
      locale={locale}
      onAddToCart={addToCart}
      onClearQuery={clearSearch}
      onClearRecentSearches={clearRecentSearches}
      onLoadMore={() => {
        if (!nextCursor || isDebouncing) return;
        setPageState((previous) => ({
          filterKey: pageFilterKey,
          cursor: nextCursor,
          pages:
            previous.filterKey === pageFilterKey ? previous.pages : [],
        }));
      }}
      onNavigate={navigate}
      onOpenFilters={openFilters}
      onOpenProduct={openProduct}
      onQueryChange={(value) => {
        setQuery(value);
        filters.updateApplied({ category: null });
        setActionNotice(null);
      }}
      onRemoveRecentSearch={removeRecentSearch}
      onRetry={() => void productsQuery.refetch()}
      onSelectCategory={selectCategory}
      onSelectRecentSearch={(item) => submitSearch(item.term)}
      onSubmitQuery={submitSearch}
      onToggleFavorite={toggleFavorite}
      cartPendingIds={cart.pendingProductIds}
      wishlistPendingIds={
        pendingWishlistProductId ? [pendingWishlistProductId] : []
      }
      productSuggestions={[]}
      professionalAccess={currentUserQuery.data?.user.professionalAccess === true}
      query={query}
      recentSearchItems={recentSearchItems}
      searchEnabled={searchEnabled}
      onBack={goBack}
      searchResults={
        searchEnabled && !isDebouncing ? currentProducts : []
      }
      resultCount={isDebouncing ? null : resultCount}
      wishlistIds={wishlistedProductIds}
    />
      <CartActionToast
        feedback={cartFeedback.feedback}
        locale={locale}
        onDismiss={cartFeedback.clearCartFeedback}
      />
    <Modal
      animationType="slide"
      onRequestClose={filters.close}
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
        onApply={filters.apply}
        onChange={filters.changeDraft}
        onClose={filters.close}
        onReset={filters.resetDraft}
        optionsError={
          categoriesQuery.isError || filterOptionsQuery.isError
            ? copy.filtersError
            : null
        }
        packageSizes={filterOptionsQuery.data?.packageSizes ?? []}
        priceRange={filterOptionsQuery.data?.priceRange ?? null}
        query={normalizedQuery}
        selectedFilterCount={filters.selectedFilterCount}
        validationError={filters.validationError}
      />
    </Modal>
    </>
  );
}
