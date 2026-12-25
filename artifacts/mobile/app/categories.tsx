import { useState, type ComponentProps } from 'react';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  useGetCurrentUser,
  useListProductCategories,
} from '@workspace/api-client-react';
import type { ProductCategory } from '@workspace/api-client-react';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HoneycombBackground } from '@/components/HoneycombBackground';
import { GuestBottomNavigation } from '@/components/GuestBottomNavigation';
import { resolveCatalogImage } from '@/lib/guestHomeCatalog';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { useAuth } from '@/providers/AuthProvider';

type Locale = 'ar' | 'en';
type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export default function CategoriesScreen() {
  const { lang } = useLocalSearchParams<{ lang?: string }>();
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { accessToken, isSessionReady } = useAuth();
  const { locale } = useAppPreferences();
  const isArabic = locale === 'ar';
  const direction = isArabic ? 'rtl' : 'ltr';
  const topInset = Platform.OS === 'web' ? 67 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : insets.bottom;
  const contentInset = Math.max(18, Math.round(width * 0.06));
  const categoriesQuery = useListProductCategories({
    query: { staleTime: 60_000, retry: 1 },
  });
  const currentUserQuery = useGetCurrentUser({
    query: {
      enabled: isSessionReady && Boolean(accessToken),
      retry: false,
    },
  });
  const [search, setSearch] = useState('');
  const [professionalNotice, setProfessionalNotice] = useState<string | null>(
    null,
  );
  const localeName = (ar: string, en: string) => (isArabic ? ar : en);
  const categories: ProductCategory[] = categoriesQuery.data?.items ?? [];
  const normalizedSearch = search.trim().toLocaleLowerCase(
    isArabic ? 'ar' : 'en',
  );
  const filteredCategories = normalizedSearch
    ? categories.filter((category) =>
        [
          category.nameAr,
          category.nameEn,
          category.descriptionAr ?? '',
          category.descriptionEn ?? '',
        ].some((value) =>
          value.toLocaleLowerCase(isArabic ? 'ar' : 'en').includes(normalizedSearch),
        ),
      )
    : categories;
  const productCountLabel = (count: number) => {
    if (!isArabic) {
      return `${count} ${count === 1 ? 'product' : 'products'}`;
    }
    if (count === 0) return 'لا توجد منتجات';
    if (count === 1) return 'منتج واحد';
    if (count === 2) return 'منتجان';
    if (count <= 10) return `${count} منتجات`;
    return `${count} منتج`;
  };

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else {
      router.replace({
        pathname: '/home',
        params: { lang: locale },
      });
    }
  };

  const openCategory = (category: ProductCategory) => {
    router.push({
      pathname: '/product-listing',
      params: {
        lang: locale,
        categoryId: category.id,
        categorySlug: category.slug,
      },
    });
  };

  const showProfessionalPrices = () => {
    setProfessionalNotice(null);
    if (!accessToken) {
      router.push({
        pathname: '/register',
        params: { lang: locale },
      });
      return;
    }

    const user = currentUserQuery.data?.user;
    if (!user) {
      setProfessionalNotice(
        localeName(
          'تعذر التحقق من الحساب حاليًا. أعد المحاولة لاحقًا.',
          'Could not verify your account right now. Please try again later.',
        ),
      );
      return;
    }

    const isProfessional =
      user.accountType === 'merchant' || user.accountType === 'pharmacist';
    if (isProfessional && !user.professionalAccess) {
      setProfessionalNotice(
        user.approvalStatus === 'rejected'
          ? localeName(
              'ما وافقنا على طلب حسابك التجاري. بتلاقي السبب بحسابك، وفيك تبعته من جديد.',
              'Your business request was not approved. Your account shows the reason, and you can send it again.',
            )
          : localeName(
              'أسعارك الخاصة بتتفعّل بعد ما نوافق على طلبك. تابعه من حسابك.',
              'Your trade prices start once we approve your request. Follow it from your account.',
            ),
      );
      return;
    }

    setProfessionalNotice(
      isProfessional
        ? localeName(
            'أسعارك الخاصة مفعّلة، وهي اللي عم تشوفها على كل المنتجات.',
            'Your trade prices are active. They are the prices you see on every product.',
          )
        : localeName(
            'هي الأسعار للمحلات والصيدليات. إذا عندك نشاط، سجّله من حسابك.',
            'These prices are for shops and pharmacies. If you run one, register it from your account.',
          ),
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <StatusBar hidden />
      <HoneycombBackground />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: topInset,
            paddingHorizontal: contentInset,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.header,
            { flexDirection: isArabic ? 'row-reverse' : 'row' },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={localeName('رجوع', 'Go back')}
            onPress={goBack}
            style={[
              styles.backButton,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
            testID="categories-back"
          >
            <MaterialCommunityIcons
              name={isArabic ? 'arrow-right' : 'arrow-left'}
              size={20}
              color={colors.foreground}
            />
          </Pressable>
          <Text
            style={[
              styles.pageTitle,
              { color: colors.foreground, writingDirection: direction },
            ]}
          >
            {localeName('التصنيفات', 'Categories')}
          </Text>
          <View style={styles.headerSpacer} />
        </View>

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
            size={20}
            color={colors.mutedForeground}
          />
          <TextInput
            accessibilityLabel={localeName(
              'ابحث في التصنيفات',
              'Search categories',
            )}
            onChangeText={setSearch}
            placeholder={localeName(
              'ابحث عن تصنيف…',
              'Search categories…',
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
            testID="categories-search"
            value={search}
          />
        </View>

        <View
          style={[
            styles.professionalBanner,
            { backgroundColor: colors.foreground },
          ]}
        >
          <View
            style={[
              styles.bannerHeading,
              { flexDirection: isArabic ? 'row-reverse' : 'row' },
            ]}
          >
            <MaterialCommunityIcons
              name="storefront-outline"
              size={23}
              color={colors.card}
            />
            <Text
              style={[
                styles.bannerTitle,
                { color: colors.card, writingDirection: direction },
              ]}
            >
              {localeName(
                'هل أنت تاجر أو صيدلي؟',
                'Are you a merchant or pharmacist?',
              )}
            </Text>
          </View>
          <Text
            style={[
              styles.bannerDescription,
              {
                color: colors.card,
                textAlign: isArabic ? 'right' : 'left',
                writingDirection: direction,
              },
            ]}
          >
            {localeName(
              'سجل حسابك لعرض قوائم أسعار الجملة والصيدليات.',
              'Register to view wholesale and pharmacy price lists.',
            )}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={showProfessionalPrices}
            style={[
              styles.bannerButton,
              { backgroundColor: colors.primary },
            ]}
            testID="categories-professional-prices"
          >
            <Text
              style={[
                styles.bannerButtonLabel,
                {
                  color: colors.primaryForeground,
                  writingDirection: direction,
                },
              ]}
            >
              {localeName('عرض الأسعار', 'View prices')}
            </Text>
            <MaterialCommunityIcons
              name={isArabic ? 'arrow-left' : 'arrow-right'}
              size={18}
              color={colors.primaryForeground}
            />
          </Pressable>
          {professionalNotice ? (
            <Text
              accessibilityRole="alert"
              style={[
                styles.professionalNotice,
                { color: colors.card, writingDirection: direction },
              ]}
              testID="categories-professional-notice"
            >
              {professionalNotice}
            </Text>
          ) : null}
        </View>

        <View
          style={[
            styles.sectionHeading,
            { flexDirection: isArabic ? 'row-reverse' : 'row' },
          ]}
        >
          <Text
            style={[
              styles.sectionTitle,
              { color: colors.foreground, writingDirection: direction },
            ]}
          >
            {localeName('تسوق حسب التصنيف', 'Shop by category')}
          </Text>
          {!categoriesQuery.isLoading && !categoriesQuery.isError ? (
            <Text
              style={[
                styles.resultCount,
                { color: colors.mutedForeground, writingDirection: direction },
              ]}
            >
              {categories.length}
            </Text>
          ) : null}
        </View>

        {categoriesQuery.isLoading ? (
          <Text
            style={[
              styles.stateMessage,
              { color: colors.mutedForeground, writingDirection: direction },
            ]}
          >
            {localeName('جارٍ تحميل التصنيفات…', 'Loading categories…')}
          </Text>
        ) : categoriesQuery.isError ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => void categoriesQuery.refetch()}
            style={[
              styles.retryButton,
              { backgroundColor: colors.secondary, borderColor: colors.border },
            ]}
            testID="categories-retry"
          >
            <Text
              style={[
                styles.retryLabel,
                { color: colors.foreground, writingDirection: direction },
              ]}
            >
              {localeName(
                'تعذر تحميل التصنيفات · أعد المحاولة',
                'Could not load categories · Retry',
              )}
            </Text>
          </Pressable>
        ) : filteredCategories.length === 0 ? (
          <Text
            style={[
              styles.stateMessage,
              { color: colors.mutedForeground, writingDirection: direction },
            ]}
            testID="categories-empty"
          >
            {search
              ? localeName(
                  'لا توجد تصنيفات مطابقة.',
                  'No categories match your search.',
                )
              : localeName('لا توجد تصنيفات حاليًا.', 'No categories yet.')}
          </Text>
        ) : (
          <View
            style={[
              styles.categoryGrid,
              { flexDirection: isArabic ? 'row-reverse' : 'row' },
            ]}
            testID="categories-list"
          >
            {filteredCategories.map((category) => {
              const categoryImage = resolveCatalogImage(category.imageRef);
              const categoryName = localeName(
                category.nameAr,
                category.nameEn,
              );
              const categoryImageAlt = localeName(
                category.imageAltAr ?? category.nameAr,
                category.imageAltEn ?? category.nameEn,
              );
              const categoryDescription = isArabic
                ? category.descriptionAr
                : category.descriptionEn;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={categoryName}
                  key={category.id}
                  onPress={() => openCategory(category)}
                  style={[
                    styles.categoryCard,
                    { backgroundColor: colors.card, borderColor: colors.border },
                  ]}
                  testID={`category-open-${category.slug}`}
                >
                  <View
                    style={[
                      styles.categoryImageFrame,
                      { backgroundColor: colors.secondary },
                    ]}
                  >
                    {categoryImage ? (
                      <Image
                        accessibilityLabel={categoryImageAlt}
                        resizeMode="cover"
                        source={categoryImage}
                        style={styles.categoryImage}
                      />
                    ) : (
                      <MaterialCommunityIcons
                        name={
                          (category.iconKey as IconName | null) ?? 'hexagon-outline'
                        }
                        size={36}
                        color={colors.foreground}
                      />
                    )}
                  </View>
                  <Text
                    numberOfLines={2}
                    style={[
                      styles.categoryName,
                      { color: colors.foreground, writingDirection: direction },
                    ]}
                  >
                    {categoryName}
                  </Text>
                  {categoryDescription ? (
                    <Text
                      numberOfLines={2}
                      style={[
                        styles.categoryDescription,
                        {
                          color: colors.mutedForeground,
                          writingDirection: direction,
                        },
                      ]}
                    >
                      {categoryDescription}
                    </Text>
                  ) : null}
                  <Text
                    style={[
                      styles.productCount,
                      { color: colors.mutedForeground, writingDirection: direction },
                    ]}
                  >
                    {productCountLabel(category.productCount)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>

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
            return;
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
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingBottom: 20,
  },
  header: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 20,
  },
  pageTitle: {
    fontFamily: 'ElMessiri_700Bold',
    fontSize: 19,
    lineHeight: 26,
  },
  headerSpacer: {
    width: 40,
  },
  searchBox: {
    minHeight: 46,
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    height: 44,
    fontFamily: 'Cairo_400Regular',
    fontSize: 12,
    paddingVertical: 0,
  },
  professionalBanner: {
    borderRadius: 18,
    padding: 15,
    marginTop: 16,
  },
  bannerHeading: {
    alignItems: 'center',
    gap: 8,
  },
  bannerTitle: {
    flex: 1,
    fontFamily: 'Cairo_700Bold',
    fontSize: 15,
    lineHeight: 21,
  },
  bannerDescription: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 11,
    lineHeight: 17,
    marginTop: 6,
  },
  bannerButton: {
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 7,
    borderRadius: 12,
    paddingHorizontal: 12,
    marginTop: 12,
  },
  bannerButtonLabel: {
    fontFamily: 'Cairo_600SemiBold',
    fontSize: 12,
  },
  professionalNotice: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 10,
    lineHeight: 16,
    marginTop: 9,
  },
  sectionHeading: {
    minHeight: 30,
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
    marginBottom: 10,
  },
  sectionTitle: {
    fontFamily: 'ElMessiri_700Bold',
    fontSize: 15,
  },
  resultCount: {
    fontFamily: 'Cairo_500Medium',
    fontSize: 11,
  },
  categoryGrid: {
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 11,
  },
  categoryCard: {
    width: '48%',
    padding: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 17,
  },
  categoryImageFrame: {
    width: '100%',
    aspectRatio: 1.12,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderRadius: 12,
  },
  categoryImage: {
    width: '100%',
    height: '100%',
  },
  categoryName: {
    minHeight: 38,
    fontFamily: 'Cairo_600SemiBold',
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 8,
  },
  categoryDescription: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 9,
    lineHeight: 13,
    textAlign: 'center',
  },
  productCount: {
    fontFamily: 'Cairo_500Medium',
    fontSize: 10,
    textAlign: 'center',
    marginTop: 5,
  },
  stateMessage: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    paddingVertical: 30,
  },
  retryButton: {
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    paddingHorizontal: 12,
    marginTop: 12,
  },
  retryLabel: {
    fontFamily: 'Cairo_500Medium',
    fontSize: 11,
  },
});
