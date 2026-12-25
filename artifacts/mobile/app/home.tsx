import { useAppPreferences, useAppColorScheme } from '@/providers/AppPreferencesProvider';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
} from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  getGetWishlistQueryKey,
  useAddWishlistItem,
  useGetCurrentUser,
  useGetProductBySlug,
  useGetProductFamilyBySlug,
  useGetWishlist,
  useListProductCategories,
  useListProducts,
  useRemoveWishlistItem,
} from '@workspace/api-client-react';
import type {
  CatalogProduct,
  ProductCategory,
} from '@workspace/api-client-react';
import { BannerMotion } from '@/components/home/BannerMotion';
import { HomePerks } from '@/components/home/HomePerks';
import { HomeShortcuts } from '@/components/home/HomeShortcuts';
import { NotificationBell } from '@/components/home/NotificationBell';
import { OffersStrip } from '@/components/home/OffersStrip';
import { GuestBottomNavigation } from '@/components/GuestBottomNavigation';
import { HoneycombBackground } from '@/components/HoneycombBackground';
import { HoneyFlowMark } from '@/components/HoneyFlowMark';
import { HoneyProductCard } from '@/components/HoneyProductCard';
import { PressableScale } from '@/components/motion/PressableScale';
import { Reveal } from '@/components/motion/Reveal';
import { ProductDetailView } from '@/components/ProductDetailView';
import { CartActionToast, useCartFeedback } from '@/components/CartActionToast';
import {
  getCatalogPricePresentation,
  resolveCatalogImage,
} from '@/lib/guestHomeCatalog';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { useAuth } from '@/providers/AuthProvider';
import { useCart } from '@/providers/CartProvider';
import {
  cartActionMessage,
  cartAddSuccessMessage,
  cartFeedbackKind,
  logCartActionFailure,
} from '@/lib/cart-errors';

type Locale = 'ar' | 'en';
type HomeTab = 'home' | 'categories';
type Overlay = 'settings' | 'professional' | 'product' | null;
type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

type CatalogPageSnapshot = {
  cursor: string | null;
  items: CatalogProduct[];
  nextCursor: string | null;
  hasMore: boolean;
};

type CatalogPageState = {
  filterKey: string;
  cursor: string | undefined;
  pages: CatalogPageSnapshot[];
};

const catalogPageSize = 20;
const storeBanner = require('../assets/images/store-banner.jpg');

export default function GuestHomeScreen() {
  const { lang, categoryId, categorySlug, productId, productSlug } = useLocalSearchParams<{
    lang?: string;
    categoryId?: string;
    categorySlug?: string;
    productId?: string;
    productSlug?: string;
  }>();
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const isDark = useAppColorScheme() === 'dark';
  const { accessToken, isSessionReady, saveSession } = useAuth();
  const cart = useCart();
  const { addProduct: addCartProduct } = cart;
  const cartFeedback = useCartFeedback();
  const queryClient = useQueryClient();
  const categoriesQuery = useListProductCategories({
    query: { staleTime: 60_000, retry: 1 },
  });
  const categories: ProductCategory[] = categoriesQuery.data?.items ?? [];
  const routedCategorySlug =
    categories.find((category) => category.id === categoryId)?.slug ??
    categorySlug ??
    null;
  const currentUserQuery = useGetCurrentUser({
    query: {
      enabled: isSessionReady && Boolean(accessToken),
      retry: false,
    },
  });
  const { locale, setLocale } = useAppPreferences();
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(
    routedCategorySlug,
  );
  const [availabilityFilter, setAvailabilityFilter] = useState<
    'available' | 'all'
  >('available');
  const [selectedTab, setSelectedTab] = useState<HomeTab>('home');
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [selectedProduct, setSelectedProduct] = useState<CatalogProduct | null>(
    null,
  );
  const [productActionNotice, setProductActionNotice] = useState<string | null>(
    null,
  );
  const [cartActionPending, setCartActionPending] = useState(false);
  const [catalogPageState, setCatalogPageState] = useState<CatalogPageState>({
    filterKey: '',
    cursor: undefined,
    pages: [],
  });
  const listRef = useRef<FlatList<CatalogProduct>>(null);
  const isArabic = locale === 'ar';
  const currentUser = currentUserQuery.data?.user;
  const direction = isArabic ? 'rtl' : 'ltr';
  const topInset = Platform.OS === 'web' ? 67 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : insets.bottom;
  const pageInset = 18;
  const primaryBackground = isDark ? colors.primary : colors.foreground;
  const primaryForeground = isDark ? colors.primaryForeground : colors.card;
  const catalogFilterKey = JSON.stringify([
    debouncedQuery,
    selectedCategory,
    availabilityFilter,
  ]);
  const currentCatalogState =
    catalogPageState.filterKey === catalogFilterKey ? catalogPageState : null;
  const productCursor = currentCatalogState?.cursor;
  const productsQuery = useListProducts(
    {
      q: debouncedQuery || undefined,
      category: selectedCategory ?? undefined,
      availability: availabilityFilter,
      featuredOnly: !debouncedQuery && !selectedCategory,
      limit: catalogPageSize,
      cursor: productCursor,
    },
    {
      query: {
        staleTime: 30_000,
        retry: 1,
        refetchOnWindowFocus: false,
      },
    },
  );
  const productDetailQuery = useGetProductBySlug(
    productSlug ?? selectedProduct?.slug ?? '',
    {
      query: {
        enabled:
          overlay === 'product' && Boolean(productSlug || selectedProduct),
        staleTime: 60_000,
        retry: false,
      },
    },
  );
  const productFamilyQuery = useGetProductFamilyBySlug(
    productDetailQuery.data?.product.family?.slug ?? '',
    {
      query: {
        enabled:
          overlay === 'product' &&
          Boolean(productDetailQuery.data?.product.family?.slug),
        staleTime: 60_000,
        retry: false,
      },
    },
  );
  const wishlistQuery = useGetWishlist({
    query: {
      enabled:
        overlay === 'product' && isSessionReady && Boolean(accessToken),
      staleTime: 30_000,
      retry: false,
    },
  });
  const addWishlistMutation = useAddWishlistItem();
  const removeWishlistMutation = useRemoveWishlistItem();
  const relatedProductsQuery = useListProducts(
    {
      category: productDetailQuery.data?.product.category.slug,
      availability: 'all',
      featuredOnly: false,
      sortBy: 'catalog',
      limit: 10,
    },
    {
      query: {
        enabled:
          overlay === 'product' &&
          Boolean(productDetailQuery.data?.product.category.slug),
        staleTime: 30_000,
        retry: 1,
      },
    },
  );
  const visibleProducts = useMemo(
    () => currentCatalogState?.pages.flatMap((page) => page.items) ?? [],
    [currentCatalogState],
  );
  const lastCatalogPage = currentCatalogState?.pages.at(-1);

  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedQuery(query.trim()), 250);
    return () => clearTimeout(timeout);
  }, [query]);


  useEffect(() => {
    if (!productsQuery.data) return;
    const pageCursor = productCursor ?? null;
    const snapshot: CatalogPageSnapshot = {
      cursor: pageCursor,
      items: productsQuery.data.items,
      nextCursor: productsQuery.data.nextCursor,
      hasMore: productsQuery.data.hasMore,
    };

    setCatalogPageState((previous) => {
      const current =
        previous.filterKey === catalogFilterKey
          ? previous
          : {
              filterKey: catalogFilterKey,
              cursor: productCursor,
              pages: [],
            };
      const existingPageIndex = current.pages.findIndex(
        (page) => page.cursor === pageCursor,
      );
      if (existingPageIndex < 0) {
        return { ...current, pages: [...current.pages, snapshot] };
      }
      const pages = [...current.pages];
      pages[existingPageIndex] = snapshot;
      return { ...current, pages };
    });
  }, [catalogFilterKey, productCursor, productsQuery.data]);

  useEffect(() => {
    const error = currentUserQuery.error as { status?: number } | null;
    if (error?.status === 401) void saveSession(null);
  }, [currentUserQuery.error, saveSession]);

  useEffect(() => {
    if (currentUserQuery.data?.user.accountType === 'delivery_agent') {
      router.replace({ pathname: '/delivery-dashboard', params: { lang: locale } } as never);
    }
  }, [currentUserQuery.data?.user.accountType, locale]);

  useEffect(() => {
    setSelectedCategory(routedCategorySlug);
    setSelectedTab(routedCategorySlug ? 'categories' : 'home');
  }, [routedCategorySlug]);

  useEffect(() => {
    if (productSlug) setOverlay('product');
  }, [productSlug]);

  const localeName = (ar: string, en: string) => (isArabic ? ar : en);

  const navigateToLogin = () => {
    setOverlay(null);
    router.push({
      pathname: '/login',
      params: { lang: locale },
    });
  };

  const navigateToRegister = () => {
    setOverlay(null);
    router.push({
      pathname: '/register',
      params: { lang: locale },
    });
  };

  const navigateToCategories = () => {
    router.push({
      pathname: '/categories',
      params: { lang: locale },
    });
  };

  const openSearch = () => {
    router.push({
      pathname: '/search',
      params: { lang: locale, q: query.trim() || undefined },
    });
  };


  const closeOverlay = () => {
    setOverlay(null);
    setSelectedProduct(null);
    setProductActionNotice(null);
    if (productSlug && router.canGoBack()) router.back();
  };

  const openProduct = (product: CatalogProduct) => {
    setProductActionNotice(null);
    setSelectedProduct(product);
    setOverlay('product');
  };

  const selectCategory = (categorySlug: string) => {
    setSelectedCategory((current) =>
      current === categorySlug ? null : categorySlug,
    );
    setSelectedTab('categories');
    requestAnimationFrame(() =>
      listRef.current?.scrollToOffset({ offset: 260, animated: true }),
    );
  };

  const selectHomeTab = () => {
    setSelectedTab('home');
    setSelectedCategory(null);
    setQuery('');
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  };

  const displayWeight = (product: CatalogProduct) => {
    if (product.weight === null) {
      return localeName('الوزن غير محدد', 'Weight not specified');
    }
    if (isArabic) {
      const unit =
        product.weightUnit === 'g'
          ? 'جم'
          : product.weightUnit === 'kg'
            ? 'كجم'
            : 'مل';
      return `${product.weight} ${unit}`;
    }
    return `${product.weight} ${product.weightUnit}`;
  };

  const displayPrice = (product: CatalogProduct) => {
    return getCatalogPricePresentation(
      product,
      locale,
      currentUser?.professionalAccess === true,
    ).label;
  };

  const detailProduct = productDetailQuery.data?.product;
  const detailImageSource = resolveCatalogImage(
    detailProduct?.images[0]?.imageRef,
  );
  const detailProductIdMismatch = Boolean(
    productId && detailProduct && detailProduct.id !== productId,
  );
  const relatedProducts =
    detailProductIdMismatch || !detailProduct
      ? []
      : (relatedProductsQuery.data?.items ?? []).filter(
          (product) =>
            product.id !== detailProduct.id &&
            (!product.family ||
              product.family.slug !== detailProduct.family?.slug),
        );
  const isProductWishlisted = Boolean(
    detailProduct &&
      wishlistQuery.data?.productIds.includes(detailProduct.id),
  );
  const professionalAccountPending =
    (currentUser?.accountType === 'merchant' ||
      currentUser?.accountType === 'pharmacist') &&
    currentUser.professionalAccess !== true;
  const handleProductCart = async (
    product: CatalogProduct,
    quantity: number,
  ) => {
    setCartActionPending(true);
    try {
      const action = await addCartProduct(product.id, Math.max(1, quantity));
      setProductActionNotice(null);
      cartFeedback.showCartFeedback(
        cartAddSuccessMessage(action, locale),
        'success',
      );
    } catch (error) {
      if ((error as { code?: string }).code !== 'CART_ACTION_IN_PROGRESS') {
        logCartActionFailure(error, 'add-product');
        cartFeedback.showCartFeedback(
          cartActionMessage(error, locale),
          cartFeedbackKind(error),
        );
      }
    } finally {
      setCartActionPending(false);
    }
  };
  const toggleProductWishlist = async () => {
    if (!detailProduct) return;
    if (!accessToken || !isSessionReady) {
      navigateToLogin();
      return;
    }
    try {
      if (isProductWishlisted) {
        await removeWishlistMutation.mutateAsync({
          params: { productId: detailProduct.id },
        });
      } else {
        await addWishlistMutation.mutateAsync({
          data: { productId: detailProduct.id },
        });
      }
      await queryClient.invalidateQueries({
        queryKey: getGetWishlistQueryKey(),
      });
      setProductActionNotice(
        localeName(
          isProductWishlisted ? 'أُزيل من المفضلة.' : 'أُضيف إلى المفضلة.',
          isProductWishlisted ? 'Removed from wishlist.' : 'Added to wishlist.',
        ),
      );
    } catch (error) {
      const apiError = error as { status?: number };
      if (apiError.status === 401) {
        navigateToLogin();
        return;
      }
      setProductActionNotice(
        localeName(
          'تعذر تحديث المفضلة. أعد المحاولة.',
          'Could not update the wishlist. Please retry.',
        ),
      );
    }
  };
  const openRelatedProduct = (product: CatalogProduct) => {
    setProductActionNotice(null);
    router.push({
      pathname: '/home',
      params: {
        lang: locale,
        categorySlug: product.category.slug,
        productId: product.id,
        productSlug: product.slug,
      },
    });
  };
  const selectFamilyVariant = (product: CatalogProduct) => {
    setProductActionNotice(null);
    router.setParams({
      lang: locale,
      categorySlug: product.category.slug,
      productId: product.id,
      productSlug: product.slug,
    });
  };
  const loadMoreProducts = () => {
    if (!lastCatalogPage?.nextCursor) return;
    setCatalogPageState((previous) => ({
      filterKey: catalogFilterKey,
      cursor: lastCatalogPage.nextCursor ?? undefined,
      pages: previous.filterKey === catalogFilterKey ? previous.pages : [],
    }));
  };

  const listHeader = (
    <View
      style={[
        styles.listHeader,
        Platform.OS === 'web' && styles.webHeaderOffset,
      ]}
    >
      <View
        style={[
          styles.topBar,
          { flexDirection: isArabic ? 'row' : 'row-reverse' },
        ]}
      >
        {currentUser ? (
          <View style={styles.topActions}>
            <NotificationBell locale={locale} />
            <Pressable
              accessibilityLabel={localeName('المفضلة', 'Favourites')}
              accessibilityRole="button"
              onPress={() => router.push('/favorites' as never)}
              style={[styles.heart, { backgroundColor: colors.secondary, borderColor: colors.border }]}
              testID="home-favorites"
            >
              <MaterialCommunityIcons color={colors.foreground} name="heart-outline" size={20} />
            </Pressable>
          </View>
        ) : (
        <Pressable
          accessibilityRole="button"
          onPress={navigateToLogin}
          style={[
            styles.loginPill,
            { backgroundColor: colors.secondary, borderColor: colors.border },
          ]}
          testID="guest-login"
        >
          <MaterialCommunityIcons
            name="login"
            size={15}
            color={colors.foreground}
          />
          <Text
            style={[
              styles.loginLabel,
              {
                color: colors.foreground,
                writingDirection: direction,
              },
            ]}
          >
            {localeName('تسجيل الدخول', 'Sign in')}
          </Text>
        </Pressable>
        )}

        <View
          style={[
            styles.brandCluster,
            { flexDirection: isArabic ? 'row' : 'row-reverse' },
          ]}
        >
          <View style={{ alignItems: isArabic ? 'flex-end' : 'flex-start' }}>
            <Text style={[styles.brandName, { color: colors.foreground }]}>
              {localeName('عسل إسراء الملكي', 'Esraa Royal Honey')}
            </Text>
            <Text
              style={[
                styles.guestIndicator,
                {
                  color: colors.mutedForeground,
                  writingDirection: direction,
                },
              ]}
              onPress={currentUser?.status === 'pending_approval'
                ? () => router.push({ pathname: currentUser.businessFileNeeded ? '/professional-registration' : '/account-verification-status', params: { lang: locale } } as never)
                : undefined}
              testID="home-account-state"
            >
              {currentUser
                ? currentUser.businessFileNeeded
                  ? localeName('كمّل بيانات نشاطك', 'Finish your business details')
                : currentUser.status === 'pending_approval'
                  ? localeName(
                      'حسابك التجاري لسا ما تفعّل',
                      'Business account not active yet',
                    )
                  : currentUser.fullName
                : localeName('وضع التصفح كضيف', 'Browsing as guest')}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={localeName('الإعدادات', 'Settings')}
            onPress={() => setOverlay('settings')}
            hitSlop={6}
            testID="guest-settings"
          >
            <HoneyFlowMark size={46} />
          </Pressable>
        </View>
      </View>

      <View
        style={[
          styles.searchShell,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            flexDirection: isArabic ? 'row-reverse' : 'row',
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={localeName('فتح البحث', 'Open search')}
          hitSlop={8}
          onPress={openSearch}
          testID="guest-open-search"
        >
          <MaterialCommunityIcons
            name="magnify"
            size={21}
            color={colors.foreground}
          />
        </Pressable>
        <TextInput
          accessibilityLabel={localeName('ابحث عن المنتجات', 'Search products')}
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={120}
          onChangeText={setQuery}
          onSubmitEditing={openSearch}
          placeholder={localeName(
            'ابحث عن عسل السدر، الجبلي، حبة البركة…',
            'Search Sidr, Mountain, Black seed honey…',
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
          testID="guest-search"
          value={query}
        />
      </View>

      <Reveal>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={localeName(
          'عسل إسراء الملكي، تصفح المنتجات',
          'Esraa Royal Honey, browse products',
        )}
        onPress={() =>
          router.push({ pathname: '/product-listing', params: { lang: locale } })
        }
        pressedScale={0.98}
        style={[styles.promotion, { backgroundColor: colors.foreground }]}
        testID="guest-promotion"
      >
        <BannerMotion source={storeBanner} />
      </PressableScale>
      </Reveal>

      <Reveal index={1}>
        <HomeShortcuts locale={locale} signedIn={Boolean(currentUser)} />
      </Reveal>
      <Reveal index={2}>
        <HomePerks />
      </Reveal>
      <Reveal index={3}>
        <OffersStrip locale={locale} onOpen={openProduct} />
      </Reveal>

      <Reveal index={4} style={styles.categoriesSection}>
        <View
          style={[
            styles.sectionHeading,
            { flexDirection: isArabic ? 'row-reverse' : 'row' },
          ]}
        >
          <Text
            style={[
              styles.sectionTitle,
              {
                color: colors.foreground,
                writingDirection: direction,
              },
            ]}
          >
            {localeName('التصنيفات', 'Categories')}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={navigateToCategories}
            style={[
              styles.viewAll,
              { flexDirection: isArabic ? 'row-reverse' : 'row' },
            ]}
            testID="guest-view-categories"
          >
            <Text
              style={[
                styles.viewAllLabel,
                {
                  color: colors.mutedForeground,
                  writingDirection: direction,
                },
              ]}
            >
              {localeName('عرض الكل', 'View all')}
            </Text>
            <MaterialCommunityIcons
              name={isArabic ? 'chevron-left' : 'chevron-right'}
              size={16}
              color={colors.mutedForeground}
            />
          </Pressable>
        </View>

        <View
          style={[
            styles.categoryRow,
            { flexDirection: isArabic ? 'row-reverse' : 'row' },
          ]}
        >
          {categories.map((category) => {
            const selected = selectedCategory === category.slug;
            const categoryImage = resolveCatalogImage(category.imageRef);
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected }}
                key={category.id}
                onPress={() => selectCategory(category.slug)}
                style={[
                  styles.categoryCard,
                  {
                    backgroundColor: colors.card,
                    borderColor: selected ? colors.primary : colors.border,
                    borderWidth: selected ? 1.5 : StyleSheet.hairlineWidth,
                  },
                ]}
                testID={`guest-category-${category.slug}`}
              >
                <View
                  style={[
                    styles.categoryIconTile,
                    { backgroundColor: colors.secondary },
                  ]}
                >
                  {categoryImage ? (
                    <Image
                      accessibilityLabel={
                        localeName(
                          category.imageAltAr ?? category.nameAr,
                          category.imageAltEn ?? category.nameEn,
                        ) ?? undefined
                      }
                      resizeMode="cover"
                      source={categoryImage}
                      style={styles.categoryImage}
                    />
                  ) : (
                    <MaterialCommunityIcons
                      name={(category.iconKey as IconName | null) ?? 'flower'}
                      size={20}
                      color={colors.foreground}
                    />
                  )}
                </View>
                <Text
                  numberOfLines={1}
                  style={[
                    styles.categoryLabel,
                    {
                      color: colors.foreground,
                      writingDirection: direction,
                    },
                  ]}
                >
                  {localeName(category.nameAr, category.nameEn)}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {categoriesQuery.isLoading ? (
          <Text
            style={[
              styles.inlineStatus,
              { color: colors.mutedForeground, writingDirection: direction },
            ]}
          >
            {localeName('جارٍ تحميل التصنيفات…', 'Loading categories…')}
          </Text>
        ) : categoriesQuery.isError ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => void categoriesQuery.refetch()}
            style={styles.inlineRetry}
            testID="guest-category-retry"
          >
            <Text
              style={[
                styles.inlineStatus,
                { color: colors.link, writingDirection: direction },
              ]}
            >
              {localeName(
                'تعذر تحميل التصنيفات · أعد المحاولة',
                'Could not load categories · Retry',
              )}
            </Text>
          </Pressable>
        ) : categories.length === 0 ? (
          <Text
            style={[
              styles.inlineStatus,
              { color: colors.mutedForeground, writingDirection: direction },
            ]}
          >
            {localeName('لا توجد تصنيفات حاليًا.', 'No categories yet.')}
          </Text>
        ) : null}
      </Reveal>

      <View
        style={[
          styles.featuredHeading,
          { flexDirection: isArabic ? 'row-reverse' : 'row' },
        ]}
      >
        <Text
          style={[
            styles.sectionTitle,
            { color: colors.foreground, writingDirection: direction },
          ]}
        >
          {query.trim()
            ? localeName('نتائج البحث', 'Search results')
            : selectedCategory
              ? localeName(
                  categories.find(
                    (category) => category.slug === selectedCategory,
                  )?.nameAr ?? 'المنتجات',
                  categories.find(
                    (category) => category.slug === selectedCategory,
                  )?.nameEn ?? 'Products',
                )
              : localeName('منتجات مميزة', 'Featured products')}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => setOverlay('professional')}
          testID="guest-professional-prices"
        >
          <Text
            style={[
              styles.professionalLink,
              {
                color: colors.foreground,
                writingDirection: direction,
              },
            ]}
          >
            {localeName(
              'أسعار التجار والصيدليات',
              'Merchant & pharmacy prices',
            )}
          </Text>
        </Pressable>
      </View>
      <View
        style={[
          styles.availabilityFilterRow,
          { alignItems: isArabic ? 'flex-end' : 'flex-start' },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityState={{
            selected: availabilityFilter === 'available',
          }}
          onPress={() =>
            setAvailabilityFilter((current) =>
              current === 'available' ? 'all' : 'available',
            )
          }
          style={[
            styles.availabilityFilter,
            {
              backgroundColor: colors.secondary,
              borderColor: colors.border,
              flexDirection: isArabic ? 'row-reverse' : 'row',
            },
          ]}
          testID="guest-availability-filter"
        >
          <MaterialCommunityIcons
            name={
              availabilityFilter === 'available'
                ? 'check-circle'
                : 'filter-variant'
            }
            size={14}
            color={colors.foreground}
          />
          <Text
            style={[
              styles.availabilityFilterLabel,
              { color: colors.foreground, writingDirection: direction },
            ]}
          >
            {availabilityFilter === 'available'
              ? localeName('المتوفر فقط', 'Available only')
              : localeName('كل حالات التوفر', 'All availability')}
          </Text>
        </Pressable>
      </View>
    </View>
  );

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <StatusBar hidden />
      <HoneycombBackground />
      <FlatList
        ref={listRef}
        columnWrapperStyle={[
          styles.productRow,
          { flexDirection: isArabic ? 'row-reverse' : 'row' },
        ]}
        contentContainerStyle={[
          styles.listContent,
          {
            paddingTop: topInset,
            paddingHorizontal: pageInset,
            paddingBottom: 18,
          },
        ]}
        data={visibleProducts}
        initialNumToRender={6}
        ItemSeparatorComponent={() => <View style={styles.productRowGap} />}
        keyExtractor={(product) => product.id}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={() => {
          const loading =
            productsQuery.isLoading ||
            (!currentCatalogState && !productsQuery.isError);
          const message = loading
            ? localeName('جارٍ تحميل المنتجات…', 'Loading products…')
            : productsQuery.isError
              ? localeName(
                  'تعذر تحميل المنتجات. أعد المحاولة.',
                  'Could not load products. Please retry.',
                )
              : localeName(
                  'لا توجد منتجات مطابقة لبحثك.',
                  'No products match your search.',
                );
          return (
            <View style={styles.emptyState}>
              <Text
                style={[
                  styles.emptyMessage,
                  {
                    color: productsQuery.isError
                      ? colors.primary
                      : colors.mutedForeground,
                    writingDirection: direction,
                  },
                ]}
              >
                {message}
              </Text>
              {productsQuery.isError ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void productsQuery.refetch()}
                  style={[
                    styles.paginationButton,
                    {
                      backgroundColor: colors.secondary,
                      borderColor: colors.border,
                    },
                  ]}
                  testID="guest-products-retry"
                >
                  <Text
                    style={[
                      styles.paginationLabel,
                      { color: colors.foreground, writingDirection: direction },
                    ]}
                  >
                    {localeName('إعادة المحاولة', 'Try again')}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          );
        }}
        ListFooterComponent={() => {
          if (productsQuery.isError && visibleProducts.length > 0) {
            return (
              <Pressable
                accessibilityRole="button"
                onPress={() => void productsQuery.refetch()}
                style={[
                  styles.paginationButton,
                  {
                    backgroundColor: colors.secondary,
                    borderColor: colors.border,
                  },
                ]}
                testID="guest-products-retry-more"
              >
                <Text
                  style={[
                    styles.paginationLabel,
                    { color: colors.foreground, writingDirection: direction },
                  ]}
                >
                  {localeName(
                    'تعذر تحميل المزيد · أعد المحاولة',
                    'Could not load more · Retry',
                  )}
                </Text>
              </Pressable>
            );
          }
          if (productsQuery.isFetching && visibleProducts.length > 0) {
            return (
              <Text
                style={[
                  styles.inlineStatus,
                  {
                    color: colors.mutedForeground,
                    writingDirection: direction,
                  },
                ]}
              >
                {localeName('جارٍ تحميل المزيد…', 'Loading more…')}
              </Text>
            );
          }
          if (!lastCatalogPage?.hasMore) return null;
          return (
            <Pressable
              accessibilityRole="button"
              disabled={productsQuery.isFetching}
              onPress={loadMoreProducts}
              style={[
                styles.paginationButton,
                {
                  backgroundColor: colors.secondary,
                  borderColor: colors.border,
                  opacity: productsQuery.isFetching ? 0.6 : 1,
                },
              ]}
              testID="guest-products-load-more"
            >
              <Text
                style={[
                  styles.paginationLabel,
                  { color: colors.foreground, writingDirection: direction },
                ]}
              >
                {localeName('عرض المزيد', 'Load more')}
              </Text>
            </Pressable>
          );
        }}
        ListHeaderComponent={listHeader}
        numColumns={2}
        renderItem={({ item, index }) => (
          <Reveal index={index < 6 ? 2 + index : index % 2} style={styles.productCell}>
            <HoneyProductCard
              locale={locale}
              onAddToCart={() => void handleProductCart(item, 1)}
              onOpen={() => openProduct(item)}
              professionalAccess={currentUser?.professionalAccess === true}
              cartPending={cart.pendingProductIds.includes(item.id)}
              product={item}
            />
          </Reveal>
        )}
        showsVerticalScrollIndicator={false}
        testID="guest-product-list"
      />

      <GuestBottomNavigation
        activeTab={selectedTab}
        bottomInset={bottomInset}
        locale={locale}
        onNavigate={(tab) => {
          if (tab === 'home') selectHomeTab();
          else if (tab === 'categories') navigateToCategories();
          else if (tab === 'cart') {
            router.push({ pathname: '/cart', params: { lang: locale } });
          } else router.push({ pathname: '/account' });
        }}
      />

      <Modal
        animationType="fade"
        onRequestClose={closeOverlay}
        transparent
        visible={overlay !== null && overlay !== 'product'}
      >
        <View style={styles.modalRoot}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={localeName('إغلاق', 'Close')}
            onPress={closeOverlay}
            style={[
              StyleSheet.absoluteFill,
              styles.modalScrim,
              {
                backgroundColor: isDark ? colors.background : colors.foreground,
              },
            ]}
          />
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                paddingBottom: Math.max(bottomInset, 20),
              },
            ]}
          >
            {overlay === 'settings' ? (
              <>
                <View style={styles.modalHeader}>
                  <Text
                    style={[styles.modalTitle, { color: colors.foreground }]}
                  >
                    {localeName('الإعدادات', 'Settings')}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={closeOverlay}
                    style={styles.modalClose}
                    testID="guest-menu-close"
                  >
                    <MaterialCommunityIcons
                      name="close"
                      size={22}
                      color={colors.foreground}
                    />
                  </Pressable>
                </View>
                <Text
                  style={[
                    styles.modalSectionLabel,
                    {
                      color: colors.mutedForeground,
                      writingDirection: direction,
                    },
                  ]}
                >
                  {localeName('اللغة', 'Language')}
                </Text>
                <View style={styles.languageRow}>
                  {(['ar', 'en'] as const).map((language) => (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ selected: locale === language }}
                      key={language}
                      onPress={() => setLocale(language)}
                      style={[
                        styles.languageChoice,
                        {
                          backgroundColor:
                            locale === language
                              ? colors.secondary
                              : colors.background,
                          borderColor:
                            locale === language
                              ? colors.primary
                              : colors.border,
                        },
                      ]}
                      testID={`guest-language-${language}`}
                    >
                      <Text
                        style={[
                          styles.languageLabel,
                          {
                            color: colors.foreground,
                            writingDirection: language === 'ar' ? 'rtl' : 'ltr',
                          },
                        ]}
                      >
                        {language === 'ar' ? 'العربية' : 'English'}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                {currentUser ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      setOverlay(null);
                      router.push({ pathname: '/account', params: { lang: locale } } as never);
                    }}
                    style={[styles.modalAction, { backgroundColor: primaryBackground }]}
                    testID="home-menu-account"
                  >
                    <Text style={[styles.modalActionLabel, { color: primaryForeground }]}>
                      {localeName('حسابي', 'My account')}
                    </Text>
                  </Pressable>
                ) : (
                <>
                <Pressable
                  accessibilityRole="button"
                  onPress={navigateToRegister}
                  style={[
                    styles.modalAction,
                    { backgroundColor: primaryBackground },
                  ]}
                  testID="guest-register"
                >
                  <Text
                    style={[
                      styles.modalActionLabel,
                      { color: primaryForeground },
                    ]}
                  >
                    {localeName('إنشاء حساب جديد', 'Create an account')}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={navigateToLogin}
                  style={[
                    styles.modalSecondaryAction,
                    { borderColor: colors.border },
                  ]}
                  testID="guest-menu-login"
                >
                  <Text
                    style={[
                      styles.modalSecondaryLabel,
                      { color: colors.foreground, writingDirection: direction },
                    ]}
                  >
                    {localeName('تسجيل الدخول', 'Sign in')}
                  </Text>
                </Pressable>
                </>
                )}
              </>
            ) : overlay === 'professional' ? (
              <>
                <View style={styles.modalHeader}>
                  <Text
                    style={[styles.modalTitle, { color: colors.foreground }]}
                  >
                    {localeName(
                      'أسعار التجار والصيدليات',
                      'Merchant & pharmacy prices',
                    )}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={closeOverlay}
                    style={styles.modalClose}
                    testID="guest-professional-close"
                  >
                    <MaterialCommunityIcons
                      name="close"
                      size={22}
                      color={colors.foreground}
                    />
                  </Pressable>
                </View>
                <Text
                  style={[
                    styles.modalDescription,
                    {
                      color: colors.mutedForeground,
                      writingDirection: direction,
                    },
                  ]}
                >
                  {localeName(
                    'الأسعار الخاصة للمحلات والصيدليات. سجّل دخولك بحساب نشاطك لتشوفها.',
                    'Trade prices are for shops and pharmacies. Sign in with your business account to see them.',
                  )}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={navigateToLogin}
                  style={[
                    styles.modalAction,
                    { backgroundColor: primaryBackground },
                  ]}
                  testID="guest-professional-login"
                >
                  <Text
                    style={[
                      styles.modalActionLabel,
                      { color: primaryForeground },
                    ]}
                  >
                    {localeName('تسجيل الدخول', 'Sign in')}
                  </Text>
                </Pressable>
              </>
            ) : selectedProduct || productSlug ? (
              <>
                <View style={styles.modalHeader}>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.modalTitle,
                      {
                        color: colors.foreground,
                        writingDirection: direction,
                        flex: 1,
                      },
                    ]}
                  >
                    {localeName(
                      detailProduct?.nameAr ??
                        selectedProduct?.nameAr ??
                        'تفاصيل المنتج',
                      detailProduct?.nameEn ??
                        selectedProduct?.nameEn ??
                        'Product details',
                    )}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={closeOverlay}
                    style={styles.modalClose}
                    testID="guest-product-close"
                  >
                    <MaterialCommunityIcons
                      name="close"
                      size={22}
                      color={colors.foreground}
                    />
                  </Pressable>
                </View>
                {productDetailQuery.isLoading ? (
                  <Text
                    style={[
                      styles.detailStatus,
                      {
                        color: colors.mutedForeground,
                        writingDirection: direction,
                      },
                    ]}
                  >
                    {localeName(
                      'جارٍ تحميل تفاصيل المنتج…',
                      'Loading product details…',
                    )}
                  </Text>
                ) : productDetailQuery.isError ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => void productDetailQuery.refetch()}
                    style={[
                      styles.paginationButton,
                      {
                        backgroundColor: colors.secondary,
                        borderColor: colors.border,
                      },
                    ]}
                    testID="guest-product-details-retry"
                  >
                    <Text
                      style={[
                        styles.paginationLabel,
                        {
                          color: colors.foreground,
                          writingDirection: direction,
                        },
                      ]}
                    >
                      {localeName(
                        'تعذر تحميل التفاصيل · أعد المحاولة',
                        'Could not load details · Retry',
                      )}
                    </Text>
                  </Pressable>
                ) : detailProduct ? (
                  <>
                    {detailImageSource ? (
                      <Image
                        accessibilityLabel={
                          (isArabic
                            ? detailProduct.images[0]?.altAr
                            : detailProduct.images[0]?.altEn) ??
                          localeName(detailProduct.nameAr, detailProduct.nameEn)
                        }
                        resizeMode="cover"
                        source={detailImageSource}
                        style={styles.modalProductImage}
                      />
                    ) : (
                      <View
                        style={[
                          styles.modalProductImage,
                          styles.productImageFallback,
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
                    {detailProduct.isSample ? (
                      <Text
                        style={[
                          styles.sampleDataNotice,
                          {
                            alignSelf: isArabic ? 'flex-end' : 'flex-start',
                            backgroundColor: colors.secondary,
                            color: colors.foreground,
                            writingDirection: direction,
                          },
                        ]}
                      >
                        {localeName('بيانات تجريبية', 'Sample data')}
                      </Text>
                    ) : null}
                    <Text
                      style={[
                        styles.modalDescription,
                        {
                          color: colors.mutedForeground,
                          writingDirection: direction,
                        },
                      ]}
                    >
                      {localeName(
                        detailProduct.descriptionAr,
                        detailProduct.descriptionEn,
                      )}
                    </Text>
                    <View
                      style={[
                        styles.productInfoRow,
                        { flexDirection: isArabic ? 'row-reverse' : 'row' },
                      ]}
                    >
                      <Text
                        style={[
                          styles.productInfo,
                          {
                            color: colors.mutedForeground,
                            writingDirection: direction,
                          },
                        ]}
                      >
                        {localeName('الوزن', 'Weight')}:{' '}
                        {displayWeight(detailProduct)}
                      </Text>
                      {detailProduct.originAr || detailProduct.originEn ? (
                        <Text
                          style={[
                            styles.productInfo,
                            {
                              color: colors.mutedForeground,
                              writingDirection: direction,
                            },
                          ]}
                        >
                          {localeName('المنشأ', 'Origin')}:{' '}
                          {localeName(
                            detailProduct.originAr ?? '',
                            detailProduct.originEn ?? '',
                          )}
                        </Text>
                      ) : null}
                    </View>
                    <Text
                      style={[
                        styles.productInfo,
                        {
                          color:
                            detailProduct.availability === 'available'
                              ? colors.primary
                              : colors.mutedForeground,
                          writingDirection: direction,
                        },
                      ]}
                    >
                      {detailProduct.availability === 'available'
                        ? localeName('متوفر', 'Available')
                        : localeName(
                            'غير متوفر حاليًا',
                            'Currently unavailable',
                          )}
                    </Text>
                    <Text
                      style={[
                        styles.modalPrice,
                        {
                          color: colors.foreground,
                          writingDirection: direction,
                        },
                      ]}
                    >
                      {displayPrice(detailProduct)}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={
                        detailProduct.canPurchase
                          ? localeName('أضف إلى السلة', 'Add to cart')
                          : localeName('غير متاح للشراء', 'Not available to order')
                      }
                      accessibilityState={{
                        disabled: !detailProduct.canPurchase || cartActionPending,
                        busy: cartActionPending,
                      }}
                      disabled={!detailProduct.canPurchase || cartActionPending}
                      onPress={() => {
                        setProductActionNotice(null);
                        void handleProductCart(detailProduct, 1);
                      }}
                      style={[
                        styles.modalAction,
                        {
                          backgroundColor: primaryBackground,
                          opacity: !detailProduct.canPurchase || cartActionPending ? 0.55 : 1,
                        },
                      ]}
                      testID="guest-product-add"
                    >
                      <Text
                        style={[
                          styles.modalActionLabel,
                          { color: primaryForeground },
                        ]}
                      >
                        {cartActionPending
                          ? localeName('جارٍ الإضافة…', 'Adding…')
                          : detailProduct.canPurchase
                            ? localeName('أضف إلى السلة', 'Add to cart')
                            : localeName('غير متاح للشراء', 'Not available to order')}
                      </Text>
                    </Pressable>
                  </>
                ) : (
                  <Text
                    style={[
                      styles.detailStatus,
                      {
                        color: colors.mutedForeground,
                        writingDirection: direction,
                      },
                    ]}
                  >
                    {localeName(
                      'تفاصيل المنتج غير متاحة.',
                      'Product details are unavailable.',
                    )}
                  </Text>
                )}
              </>
            ) : null}
          </View>
        </View>
      </Modal>
      <Modal
        animationType="fade"
        onRequestClose={closeOverlay}
        statusBarTranslucent
        visible={overlay === 'product'}
      >
        <View
          style={[
            styles.productDetailFullScreen,
            { backgroundColor: colors.background },
          ]}
          testID="product-detail-screen"
        >
          {productDetailQuery.isLoading ? (
            <View
              style={[
                styles.productDetailState,
                { paddingTop: topInset + 24 },
              ]}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={localeName('العودة', 'Back')}
                onPress={closeOverlay}
                style={[styles.productDetailBack, isArabic && { alignSelf: 'flex-end' }]}
                testID="product-detail-loading-back"
              >
                <MaterialCommunityIcons
                  name={isArabic ? 'arrow-right' : 'arrow-left'}
                  size={22}
                  color={colors.foreground}
                />
              </Pressable>
              <ActivityIndicator color={colors.primary} size="large" />
              <Text
                style={[
                  styles.detailStatus,
                  { color: colors.mutedForeground, writingDirection: direction },
                ]}
              >
                {localeName(
                  'جارٍ تحميل تفاصيل المنتج…',
                  'Loading product details…',
                )}
              </Text>
            </View>
          ) : productDetailQuery.isError ||
            !detailProduct ||
            detailProductIdMismatch ? (
            <View
              style={[
                styles.productDetailState,
                { paddingTop: topInset + 24 },
              ]}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={localeName('العودة', 'Back')}
                onPress={closeOverlay}
                style={[styles.productDetailBack, isArabic && { alignSelf: 'flex-end' }]}
                testID="product-detail-error-back"
              >
                <MaterialCommunityIcons
                  name={isArabic ? 'arrow-right' : 'arrow-left'}
                  size={22}
                  color={colors.foreground}
                />
              </Pressable>
              <Text
                style={[
                  styles.detailStatus,
                  { color: colors.mutedForeground, writingDirection: direction },
                ]}
              >
                {detailProductIdMismatch
                  ? localeName(
                      'تعذّر مطابقة المنتج المطلوب.',
                      'The requested product could not be matched.',
                    )
                  : localeName(
                      'تعذر تحميل تفاصيل المنتج.',
                      'Could not load product details.',
                    )}
              </Text>
              {!detailProductIdMismatch ? (
                <Pressable
                  accessibilityRole="button"
                  disabled={productDetailQuery.isFetching}
                  onPress={() => void productDetailQuery.refetch()}
                  style={[
                    styles.paginationButton,
                    {
                      backgroundColor: colors.secondary,
                      borderColor: colors.border,
                      opacity: productDetailQuery.isFetching ? 0.6 : 1,
                    },
                  ]}
                  testID="product-detail-retry"
                >
                  <Text
                    style={[
                      styles.paginationLabel,
                      { color: colors.foreground, writingDirection: direction },
                    ]}
                  >
                    {localeName('إعادة المحاولة', 'Retry')}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : (
            <ProductDetailView
              key={detailProduct.id}
              cartLoading={cartActionPending}
              familyVariants={productFamilyQuery.data?.family.variants ?? []}
              pendingCartProductIds={cart.pendingProductIds}
              isWishlisted={isProductWishlisted}
              locale={locale}
              onAddToCart={handleProductCart}
              onBack={closeOverlay}
              onOpenRelated={openRelatedProduct}
              onSelectVariant={selectFamilyVariant}
              onToggleFavorite={toggleProductWishlist}
              professionalAccess={currentUser?.professionalAccess === true}
              professionalPending={professionalAccountPending}
              product={detailProduct}
              relatedLoading={relatedProductsQuery.isLoading}
              relatedProducts={relatedProducts}
              statusNotice={productActionNotice}
              wishlistLoading={
                addWishlistMutation.isPending ||
                removeWishlistMutation.isPending
              }
            />
          )}
          <CartActionToast
            feedback={cartFeedback.feedback}
            locale={locale}
            onDismiss={cartFeedback.clearCartFeedback}
          />
        </View>
      </Modal>
      {overlay === 'product' ? null : (
        <CartActionToast
          feedback={cartFeedback.feedback}
          locale={locale}
          onDismiss={cartFeedback.clearCartFeedback}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  productDetailFullScreen: {
    flex: 1,
    width: '100%',
    height: '100%',
    minHeight: 0,
  },
  productDetailState: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 24,
    gap: 18,
  },
  productDetailBack: {
    alignSelf: 'flex-start',
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    flexGrow: 1,
  },
  listHeader: {
    width: '100%',
  },
  webHeaderOffset: {
    marginTop: -60,
  },
  topActions: { flexDirection: 'row', gap: 8 },
  heart: { width: 42, height: 42, borderRadius: 21, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  topBar: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  loginPill: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
  },
  loginLabel: {
    fontFamily: 'Cairo_500Medium',
    fontSize: 11,
  },
  brandCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  brandName: {
    fontFamily: 'ElMessiri_700Bold',
    fontSize: 14,
    lineHeight: 19,
  },
  guestIndicator: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 9,
    lineHeight: 13,
  },
  settingsButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchShell: {
    height: 48,
    borderWidth: 1,
    borderRadius: 13,
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 13,
    marginTop: 13,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    height: 44,
    fontFamily: 'Cairo_400Regular',
    fontSize: 12,
    paddingVertical: 0,
  },
  promotion: {
    aspectRatio: 1200 / 630,
    overflow: 'hidden',
    borderRadius: 22,
    marginTop: 19,
  },
  categoriesSection: {
    marginTop: 18,
  },
  sectionHeading: {
    minHeight: 28,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontFamily: 'ElMessiri_700Bold',
    fontSize: 17,
    lineHeight: 25,
  },
  viewAll: {
    alignItems: 'center',
    gap: 1,
  },
  viewAllLabel: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 11,
  },
  categoryRow: {
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 9,
  },
  categoryCard: {
    flex: 1,
    flexBasis: '22%',
    minWidth: 0,
    minHeight: 83,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 15,
    paddingHorizontal: 3,
    paddingVertical: 7,
  },
  categoryIconTile: {
    width: 39,
    height: 39,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 5,
  },
  categoryImage: {
    width: '100%',
    height: '100%',
    borderRadius: 20,
  },
  categoryLabel: {
    fontFamily: 'Cairo_500Medium',
    fontSize: 10,
    lineHeight: 14,
  },
  featuredHeading: {
    minHeight: 31,
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
    marginBottom: 8,
  },
  availabilityFilterRow: {
    minHeight: 30,
    marginBottom: 10,
  },
  availabilityFilter: {
    minHeight: 28,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 9,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
  },
  availabilityFilterLabel: {
    fontFamily: 'Cairo_500Medium',
    fontSize: 10,
  },
  inlineStatus: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 11,
    lineHeight: 17,
    textAlign: 'center',
    marginTop: 9,
    marginBottom: 3,
  },
  inlineRetry: {
    alignSelf: 'center',
  },
  professionalLink: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 10,
    textDecorationLine: 'underline',
  },
  // Keeps a single last product at half width instead of stretching it.
  productCell: { flex: 1, minWidth: 0, maxWidth: '48.5%' },
  productRow: {
    gap: 11,
  },
  productRowGap: {
    height: 12,
  },
  emptyMessage: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 13,
    textAlign: 'center',
    paddingVertical: 32,
  },
  emptyState: {
    alignItems: 'center',
  },
  paginationButton: {
    minHeight: 36,
    alignSelf: 'center',
    justifyContent: 'center',
    paddingHorizontal: 15,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 18,
    marginTop: 8,
    marginBottom: 14,
  },
  paginationLabel: {
    fontFamily: 'Cairo_500Medium',
    fontSize: 11,
    textAlign: 'center',
  },
  detailStatus: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 12,
    textAlign: 'center',
    paddingVertical: 24,
  },
  sampleDataNotice: {
    overflow: 'hidden',
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 5,
    fontFamily: 'Cairo_500Medium',
    fontSize: 10,
    marginTop: 10,
  },
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalScrim: {
    opacity: 0.46,
  },
  modalCard: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    paddingTop: 22,
    paddingHorizontal: 22,
  },
  modalHeader: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 12,
  },
  modalTitle: {
    fontFamily: 'ElMessiri_700Bold',
    fontSize: 18,
    lineHeight: 25,
  },
  modalClose: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSectionLabel: {
    fontFamily: 'Cairo_500Medium',
    fontSize: 12,
    marginBottom: 8,
  },
  languageRow: {
    flexDirection: 'row',
    gap: 9,
    marginBottom: 16,
  },
  languageChoice: {
    flex: 1,
    minHeight: 42,
    borderWidth: 1,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  languageLabel: {
    fontFamily: 'Cairo_500Medium',
    fontSize: 13,
  },
  modalDescription: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 13,
    lineHeight: 21,
    marginBottom: 15,
  },
  modalAction: {
    minHeight: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 9,
  },
  modalActionLabel: {
    fontFamily: 'Cairo_600SemiBold',
    fontSize: 13,
  },
  modalSecondaryAction: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 9,
  },
  modalSecondaryLabel: {
    fontFamily: 'Cairo_500Medium',
    fontSize: 13,
  },
  modalProductImage: {
    width: '100%',
    height: 180,
    borderRadius: 14,
    marginBottom: 12,
  },
  productImageFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  productInfoRow: {
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 9,
  },
  productInfo: {
    flex: 1,
    fontFamily: 'Cairo_400Regular',
    fontSize: 11,
  },
  modalPrice: {
    fontFamily: 'Cairo_700Bold',
    fontSize: 17,
    textAlign: 'right',
    marginBottom: 5,
  },
});
