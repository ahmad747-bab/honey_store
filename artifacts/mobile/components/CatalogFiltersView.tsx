import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  HONEYFLOW_CURRENCY,
  type ProductCategory,
} from '@workspace/api-client-react';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

export type FilterAvailability = 'available' | 'unavailable' | 'all';
export type FilterSortBy =
  | 'newest'
  | 'price_asc'
  | 'price_desc'
  | 'name_asc'
  | 'relevance';

export type FilterDraft = {
  category: string | null;
  availability: FilterAvailability;
  minPrice: string;
  maxPrice: string;
  weight: number | null;
  weightUnit: 'g' | 'kg' | 'ml' | null;
  sortBy: FilterSortBy;
};

export type CatalogFiltersViewProps = {
  locale: 'ar' | 'en';
  query: string;
  draft: FilterDraft;
  categories: ProductCategory[];
  packageSizes: { weight: number; weightUnit: 'g' | 'kg' | 'ml' }[];
  priceRange: { min: number; max: number } | null;
  selectedFilterCount: number;
  validationError: string | null;
  optionsError: string | null;
  isLoadingOptions: boolean;
  onChange: (partial: Partial<FilterDraft>) => void;
  onClose: () => void;
  onReset: () => void;
  onApply: () => void;
};

export default function CatalogFiltersView({
  locale,
  query,
  draft,
  categories,
  packageSizes,
  priceRange,
  selectedFilterCount,
  validationError,
  optionsError,
  isLoadingOptions,
  onChange,
  onClose,
  onReset,
  onApply,
}: CatalogFiltersViewProps) {
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const isArabic = locale === 'ar';
  const direction = isArabic ? 'rtl' : 'ltr';
  const rowDirection = isArabic ? 'row-reverse' : 'row';
  const t = (ar: string, en: string) => (isArabic ? ar : en);
  const hasQuery = query.trim().length >= 2;

  const sortOptions: { value: FilterSortBy; label: string; icon: string }[] = [
    ...(hasQuery
      ? [{ value: 'relevance' as const, label: t('الأكثر صلة', 'Most relevant'), icon: 'text-search' }]
      : []),
    { value: 'newest', label: t('الأحدث', 'Newest'), icon: 'clock-outline' },
    { value: 'price_asc', label: t('السعر: الأقل أولاً', 'Price: low to high'), icon: 'sort-ascending' },
    { value: 'price_desc', label: t('السعر: الأعلى أولاً', 'Price: high to low'), icon: 'sort-descending' },
    { value: 'name_asc', label: t('الاسم: أ–ي', 'Name: A–Z'), icon: 'sort-alphabetical-ascending' },
  ];

  const cardStyle = {
    backgroundColor: colors.card,
    borderColor: colors.border,
  };
  const sectionHeading = (title: string, detail?: string) => (
    <View style={[styles.sectionHeading, { flexDirection: rowDirection }]}>
      <Text style={[styles.sectionTitle, { color: colors.foreground, writingDirection: direction }]}>
        {title}
      </Text>
      {detail ? (
        <Text style={[styles.sectionDetail, { color: colors.mutedForeground, writingDirection: direction }]}>
          {detail}
        </Text>
      ) : null}
    </View>
  );

  const renderChoice = (
    label: string,
    selected: boolean,
    onPress: () => void,
    testID: string,
    icon?: string,
  ) => (
    <Pressable
      key={testID}
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      testID={testID}
      style={[
        styles.choice,
        {
          flexDirection: rowDirection,
          backgroundColor: selected ? colors.secondary : colors.background,
          borderColor: selected ? colors.primary : colors.border,
        },
      ]}
    >
      {icon ? (
        <MaterialCommunityIcons
          name={icon as never}
          size={17}
          color={selected ? colors.primary : colors.mutedForeground}
        />
      ) : null}
      <Text
        numberOfLines={2}
        style={[
          styles.choiceText,
          {
            color: selected ? colors.foreground : colors.cardForeground,
            writingDirection: direction,
          },
        ]}
      >
        {label}
      </Text>
      {selected ? <MaterialCommunityIcons name="check" size={16} color={colors.primary} /> : null}
    </Pressable>
  );

  const sortLabel = sortOptions.find((option) => option.value === draft.sortBy)?.label ??
    t('الأحدث', 'Newest');
  const availableLabel = t('متوفر', 'Available');
  const unavailableLabel = t('غير متوفر', 'Unavailable');
  const allLabel = t('الكل', 'All products');

  return (
    <KeyboardAvoidingView
      behavior="padding"
      keyboardVerticalOffset={0}
      style={[
        styles.screen,
        { backgroundColor: colors.background, paddingTop: insets.top },
      ]}
      testID="catalog-filters-screen"
    >
      <View style={[styles.header, { borderBottomColor: colors.border, flexDirection: rowDirection }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('إغلاق عوامل التصفية', 'Close filters')}
          onPress={onClose}
          hitSlop={10}
          style={[
            styles.iconButton,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
          testID="catalog-filters-close"
        >
          <MaterialCommunityIcons name={isArabic ? 'arrow-right' : 'arrow-left'} size={22} color={colors.foreground} />
        </Pressable>
        <View style={styles.headerTitleWrap}>
          <Text style={[styles.eyebrow, { color: colors.mutedForeground, writingDirection: direction }]}>
            {t('اكتشف ما يناسبك', 'FIND YOUR HONEY')}
          </Text>
          <Text style={[styles.title, { color: colors.foreground, writingDirection: direction }]}>
            {t('التصفية والترتيب', 'Filters & sort')}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('إعادة ضبط عوامل التصفية', 'Reset filters')}
          onPress={onReset}
          hitSlop={8}
          style={styles.resetButton}
          testID="catalog-filters-reset"
        >
          <Text style={[styles.resetText, { color: colors.link, writingDirection: direction }]}>
            {t('إعادة ضبط', 'Reset')}
          </Text>
        </Pressable>
      </View>

      <KeyboardAwareScrollViewCompat
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 18) + 104 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        testID="catalog-filters-scroll"
      >
        <View style={[styles.selectionBanner, { backgroundColor: colors.secondary, flexDirection: rowDirection }]}>
          <View style={[styles.countDot, { backgroundColor: colors.primary }]}>
            <Text style={[styles.countText, { color: colors.primaryForeground }]}>{selectedFilterCount}</Text>
          </View>
          <Text style={[styles.selectionText, { color: colors.foreground, writingDirection: direction }]}>
            {selectedFilterCount === 1
              ? t('عامل تصفية محدد', 'filter selected')
              : t('عوامل تصفية محددة', 'filters selected')}
          </Text>
          <MaterialCommunityIcons name="tune-variant" size={18} color={colors.primary} />
        </View>

        {optionsError ? (
          <View
            accessibilityRole="alert"
            style={[styles.validation, { backgroundColor: colors.muted, borderColor: colors.border, flexDirection: rowDirection }]}
            testID="catalog-filters-options-error"
          >
            <MaterialCommunityIcons name="cloud-alert-outline" size={19} color={colors.primary} />
            <Text style={[styles.validationText, { color: colors.foreground, writingDirection: direction }]}>
              {optionsError}
            </Text>
          </View>
        ) : null}

        <View style={[styles.card, cardStyle]}>
          {sectionHeading(t('ترتيب حسب', 'Sort by'), sortLabel)}
          <View style={styles.sortList}>
            {sortOptions.map((option) =>
              renderChoice(
                option.label,
                draft.sortBy === option.value,
                () => onChange({ sortBy: option.value }),
                `catalog-filters-sort-${option.value}`,
                option.icon,
              ),
            )}
          </View>
        </View>

        <View style={[styles.card, cardStyle]}>
          {sectionHeading(t('التصنيف', 'Category'), t('اختر نوع العسل', 'Choose a honey type'))}
          {isLoadingOptions && categories.length === 0 ? (
            <View style={styles.loadingBlock} accessibilityLabel={t('جارٍ تحميل التصنيفات', 'Loading categories')}>
              <ActivityIndicator color={colors.primary} />
              <View style={[styles.skeletonLine, { backgroundColor: colors.muted }]} />
              <View style={[styles.skeletonLine, styles.shortSkeleton, { backgroundColor: colors.muted }]} />
            </View>
          ) : (
            <View style={[styles.chipWrap, { flexDirection: rowDirection }]}>
              {renderChoice(t('كل التصنيفات', 'All categories'), draft.category === null,
                () => onChange({ category: null }), 'catalog-filters-category-all')}
              {categories.map((category) => {
                const label = isArabic ? category.nameAr : category.nameEn;
                return renderChoice(
                  label,
                  draft.category === category.slug,
                  () => onChange({ category: category.slug }),
                  `catalog-filters-category-${category.slug}`,
                );
              })}
            </View>
          )}
        </View>

        <View style={[styles.card, cardStyle]}>
          {sectionHeading(
            t('نطاق السعر', 'Price range'),
            isArabic
              ? `${HONEYFLOW_CURRENCY.nameAr} (${HONEYFLOW_CURRENCY.symbolAr})`
              : `${HONEYFLOW_CURRENCY.nameEn} (${HONEYFLOW_CURRENCY.code})`,
          )}
          <View style={[styles.priceFields, { flexDirection: rowDirection }]}>
            <View style={styles.priceField}>
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground, writingDirection: direction }]}>
                {t('من', 'Minimum')}
              </Text>
              <TextInput
                accessibilityLabel={t('أقل سعر', 'Minimum price')}
                accessibilityHint={priceRange
                  ? `${t('النطاق المتاح', 'Available range')}: ${priceRange.min}–${priceRange.max}`
                  : t('أدخل الحد الأدنى للسعر', 'Enter a minimum price')}
                keyboardType="decimal-pad"
                value={draft.minPrice}
                onChangeText={(minPrice) => onChange({ minPrice })}
                placeholder="—"
                placeholderTextColor={colors.mutedForeground}
                style={[
                  styles.priceInput,
                  { color: colors.foreground, backgroundColor: colors.background, borderColor: colors.border, writingDirection: 'ltr' },
                ]}
                testID="catalog-filters-min-price"
              />
            </View>
            <MaterialCommunityIcons name="minus" size={18} color={colors.mutedForeground} style={styles.priceDivider} />
            <View style={styles.priceField}>
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground, writingDirection: direction }]}>
                {t('إلى', 'Maximum')}
              </Text>
              <TextInput
                accessibilityLabel={t('أعلى سعر', 'Maximum price')}
                accessibilityHint={priceRange
                  ? `${t('النطاق المتاح', 'Available range')}: ${priceRange.min}–${priceRange.max}`
                  : t('أدخل الحد الأعلى للسعر', 'Enter a maximum price')}
                keyboardType="decimal-pad"
                value={draft.maxPrice}
                onChangeText={(maxPrice) => onChange({ maxPrice })}
                placeholder="—"
                placeholderTextColor={colors.mutedForeground}
                style={[
                  styles.priceInput,
                  { color: colors.foreground, backgroundColor: colors.background, borderColor: colors.border, writingDirection: 'ltr' },
                ]}
                testID="catalog-filters-max-price"
              />
            </View>
          </View>
          {priceRange ? (
            <Text style={[styles.rangeHint, { color: colors.mutedForeground, writingDirection: direction }]}>
              {t('الأسعار الظاهرة', 'Visible prices')}: {priceRange.min} – {priceRange.max}
            </Text>
          ) : (
            <Text style={[styles.rangeHint, { color: colors.mutedForeground, writingDirection: direction }]}>
              {t('لا توجد أسعار صالحة لهذه النتائج', 'No valid prices are available for these results')}
            </Text>
          )}
        </View>

        <View style={[styles.card, cardStyle]}>
          {sectionHeading(t('حجم العبوة', 'Package size'), t('حسب الوزن أو الحجم', 'Weight or volume'))}
          {isLoadingOptions && packageSizes.length === 0 ? (
            <View style={styles.loadingBlock} accessibilityLabel={t('جارٍ تحميل أحجام العبوات', 'Loading package sizes')}>
              <ActivityIndicator color={colors.primary} />
              <View style={[styles.skeletonLine, { backgroundColor: colors.muted }]} />
            </View>
          ) : packageSizes.length ? (
            <View style={[styles.chipWrap, { flexDirection: rowDirection }]}>
              {packageSizes.map((size) => {
                const selected = draft.weight === size.weight && draft.weightUnit === size.weightUnit;
                const unitLabel =
                  size.weightUnit === 'g'
                    ? t('جم', 'g')
                    : size.weightUnit === 'kg'
                      ? t('كجم', 'kg')
                      : t('مل', 'ml');
                const label = `${size.weight} ${unitLabel}`;
                return renderChoice(
                  label,
                  selected,
                  () => onChange(selected
                    ? { weight: null, weightUnit: null }
                    : { weight: size.weight, weightUnit: size.weightUnit }),
                  `catalog-filters-weight-${size.weight}-${size.weightUnit}`,
                );
              })}
            </View>
          ) : (
            <Text style={[styles.emptyOptions, { color: colors.mutedForeground, writingDirection: direction }]}>
              {t('لا توجد أحجام إضافية متاحة حالياً', 'No package sizes available right now')}
            </Text>
          )}
        </View>

        <View style={[styles.card, cardStyle]}>
          {sectionHeading(t('التوفر', 'Availability'))}
          <View style={styles.availabilityList}>
            {[
              { value: 'available' as const, label: availableLabel, icon: 'check-circle-outline' },
              { value: 'unavailable' as const, label: unavailableLabel, icon: 'close-circle-outline' },
              { value: 'all' as const, label: allLabel, icon: 'view-grid-outline' },
            ].map((option) =>
              renderChoice(
                option.label,
                draft.availability === option.value,
                () => onChange({ availability: option.value }),
                `catalog-filters-availability-${option.value}`,
                option.icon,
              ),
            )}
          </View>
        </View>

        {validationError ? (
          <View
            accessibilityRole="alert"
            style={[styles.validation, { backgroundColor: colors.muted, borderColor: colors.border, flexDirection: rowDirection }]}
            testID="catalog-filters-validation"
          >
            <MaterialCommunityIcons name="alert-circle-outline" size={19} color={colors.primary} />
            <Text style={[styles.validationText, { color: colors.foreground, writingDirection: direction }]}>
              {validationError}
            </Text>
          </View>
        ) : null}
      </KeyboardAwareScrollViewCompat>

      <View
        style={[
          styles.footer,
          {
            backgroundColor: colors.background,
            borderTopColor: colors.border,
            paddingBottom: Math.max(insets.bottom, 12),
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('تطبيق عوامل التصفية', 'Apply filters')}
          onPress={onApply}
          style={({ pressed }) => [
            styles.applyButton,
            {
              backgroundColor: colors.foreground,
              opacity: pressed ? 0.86 : 1,
              flexDirection: rowDirection,
            },
          ]}
          testID="catalog-filters-apply"
        >
          <Text style={[styles.applyText, { color: colors.card, writingDirection: direction }]}>
            {t('عرض النتائج', 'Show results')}
          </Text>
          <MaterialCommunityIcons
            name={isArabic ? 'arrow-left' : 'arrow-right'}
            size={19}
            color={colors.card}
          />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, minHeight: '100%' },
  header: {
    minHeight: 76,
    alignItems: 'center',
    paddingHorizontal: 18,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  iconButton: {
    width: 42,
    height: 42,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleWrap: { flex: 1, alignItems: 'center', gap: 3 },
  eyebrow: { fontFamily: 'Cairo_700Bold', fontSize: 9, letterSpacing: 1.45, fontWeight: '700' },
  title: { fontFamily: 'ElMessiri_700Bold', fontSize: 18, fontWeight: '700' },
  resetButton: { minWidth: 54, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  resetText: { fontFamily: 'Cairo_600SemiBold', fontSize: 12, fontWeight: '600' },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 18, paddingTop: 16, gap: 14 },
  selectionBanner: {
    minHeight: 44,
    borderRadius: 14,
    alignItems: 'center',
    paddingHorizontal: 13,
    gap: 9,
  },
  countDot: { minWidth: 23, height: 23, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  countText: { fontFamily: 'Cairo_700Bold', fontSize: 11, fontWeight: '800' },
  selectionText: { fontFamily: 'Cairo_600SemiBold', flex: 1, fontSize: 12, fontWeight: '600' },
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 14 },
  sectionHeading: { alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  sectionTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 16, fontWeight: '700' },
  sectionDetail: { fontFamily: 'Cairo_400Regular', fontSize: 11, flexShrink: 1 },
  sortList: { gap: 8 },
  choice: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 13,
    paddingHorizontal: 12,
    gap: 8,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  choiceText: { fontFamily: 'Cairo_500Medium', fontSize: 13, fontWeight: '500', flex: 1 },
  chipWrap: { flexWrap: 'wrap', gap: 8 },
  loadingBlock: { minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 12 },
  skeletonLine: { height: 14, borderRadius: 8, flex: 1, opacity: 0.75 },
  shortSkeleton: { flex: 0.55 },
  priceFields: { alignItems: 'flex-end', gap: 10 },
  priceField: { flex: 1, gap: 6 },
  fieldLabel: { fontFamily: 'Cairo_600SemiBold', fontSize: 11, fontWeight: '600' },
  priceInput: { fontFamily: 'Cairo_600SemiBold', height: 48, borderWidth: 1, borderRadius: 13, paddingHorizontal: 13, fontSize: 15, fontWeight: '600' },
  priceDivider: { marginBottom: 14 },
  rangeHint: { fontFamily: 'Cairo_400Regular', fontSize: 11, lineHeight: 16 },
  emptyOptions: { fontFamily: 'Cairo_400Regular', fontSize: 13, lineHeight: 19 },
  availabilityList: { gap: 8 },
  validation: { borderWidth: 1, borderRadius: 13, padding: 12, gap: 9, alignItems: 'center' },
  validationText: { fontFamily: 'Cairo_400Regular', flex: 1, fontSize: 12, lineHeight: 18 },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 18,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  applyButton: { minHeight: 54, borderRadius: 15, alignItems: 'center', justifyContent: 'center', gap: 10 },
  applyText: { fontFamily: 'Cairo_700Bold', fontSize: 15, fontWeight: '800' },
});
