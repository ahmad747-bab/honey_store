import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  getGetAdminProductFamiliesQueryKey,
  useCreateAdminProductFamily,
  useGetAccount,
  useGetAdminProductFamilies,
  useListProductCategories,
  useSetAdminProductFamily,
  useUpdateAdminProductFamily,
  type AdminProductFamily,
  type AdminProductVariant,
  type AdminProductFamilyCreateRequest,
} from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';
import { useAuth } from '@/providers/AuthProvider';

type VariantDraft = {
  productId: string;
  familyId: string;
  sourceSku: string;
  sizeLabelAr: string;
  sizeLabelEn: string;
};

export default function AdminProductFamiliesScreen() {
  const { locale } = useAppPreferences();
  const isArabic = locale === 'ar';
  const t = (ar: string, en: string) => (isArabic ? ar : en);
  const textDirection = isArabic ? 'rtl' : 'ltr';
  const rowDirection = isArabic ? 'row-reverse' : 'row';
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { accessToken, isSessionReady } = useAuth();
  const authenticated = isSessionReady && Boolean(accessToken);
  const accountQuery = useGetAccount({
    query: { enabled: authenticated, retry: false },
  });
  const isAdmin =
    accountQuery.data?.user.accountType === 'admin' &&
    accountQuery.data.user.status === 'active';
  const familiesQuery = useGetAdminProductFamilies({
    query: { enabled: authenticated && isAdmin, retry: false },
  });
  const categoriesQuery = useListProductCategories({
    query: { enabled: authenticated && isAdmin, retry: false },
  });
  const createFamilyMutation = useCreateAdminProductFamily();
  const updateFamilyMutation = useUpdateAdminProductFamily();
  const setFamilyMutation = useSetAdminProductFamily();
  const [editingFamilyId, setEditingFamilyId] = useState<string | null>(null);
  const [familySlug, setFamilySlug] = useState('');
  const [familyNameAr, setFamilyNameAr] = useState('');
  const [familyNameEn, setFamilyNameEn] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [variantDraft, setVariantDraft] = useState<VariantDraft | null>(null);
  const [unassignedSearch, setUnassignedSearch] = useState('');
  const [showUnassigned, setShowUnassigned] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isWorking =
    busy ||
    createFamilyMutation.isPending ||
    updateFamilyMutation.isPending ||
    setFamilyMutation.isPending;
  const topInset =
    Platform.OS === 'web' ? Math.max(insets.top, 67) : insets.top;
  const bottomInset =
    Platform.OS === 'web' ? Math.max(insets.bottom, 34) : insets.bottom;

  const refresh = async () => {
    await queryClient.invalidateQueries({
      queryKey: getGetAdminProductFamiliesQueryKey(),
    });
  };

  const resetFamilyForm = () => {
    setEditingFamilyId(null);
    setFamilySlug('');
    setFamilyNameAr('');
    setFamilyNameEn('');
    setCategoryId('');
  };

  const editFamily = (family: AdminProductFamily) => {
    setEditingFamilyId(family.id);
    setFamilySlug(family.slug);
    setFamilyNameAr(family.nameAr);
    setFamilyNameEn(family.nameEn);
    setCategoryId(family.categoryId);
    setError(null);
    setMessage(null);
  };

  const saveFamily = async () => {
    const input: AdminProductFamilyCreateRequest = {
      slug: familySlug.trim(),
      nameAr: familyNameAr.trim(),
      nameEn: familyNameEn.trim(),
      categoryId,
    };
    if (!input.slug || !input.nameAr || !input.nameEn || !categoryId) {
      setError(t('أكمل الاسمَين والمعرّف والتصنيف.', 'Enter both names, a slug, and a category.'));
      return;
    }
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      if (editingFamilyId) {
        await updateFamilyMutation.mutateAsync({
          familyId: editingFamilyId,
          data: input,
        });
        setMessage(t('تم تحديث العائلة.', 'Family updated.'));
      } else {
        await createFamilyMutation.mutateAsync({ data: input });
        setMessage(t('تم إنشاء العائلة. لم يُنشأ أو يُعدّل أي منتج.', 'Family created. No product was created or changed.'));
      }
      resetFamilyForm();
      await refresh();
    } catch {
      setError(t('تعذر حفظ العائلة. تحقق من التصنيف ومن عدم تكرار المعرّف.', 'Could not save the family. Check the category and make sure the slug is unique.'));
    } finally {
      setBusy(false);
    }
  };

  const beginVariantEdit = (
    product: AdminProductVariant,
    familyId: string | null,
  ) => {
    setVariantDraft({
      productId: product.id,
      familyId: familyId ?? '',
      sourceSku: product.sourceSku ?? '',
      sizeLabelAr: product.sizeLabelAr ?? '',
      sizeLabelEn: product.sizeLabelEn ?? '',
    });
    setError(null);
    setMessage(null);
  };

  const saveVariant = async (nextFamilyId?: string | null) => {
    if (!variantDraft) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await setFamilyMutation.mutateAsync({
        productId: variantDraft.productId,
        data: {
          familyId:
            nextFamilyId === undefined
              ? variantDraft.familyId || null
              : nextFamilyId,
          sourceSku: variantDraft.sourceSku.trim() || null,
          sizeLabelAr: variantDraft.sizeLabelAr.trim() || null,
          sizeLabelEn: variantDraft.sizeLabelEn.trim() || null,
        },
      });
      setMessage(
        nextFamilyId === null
          ? t('فُصل المنتج عن العائلة، وبقي المنتج نفسه دون حذف.', 'Product unlinked; the product itself was kept.')
          : t('تم تحديث ارتباط الحجم. السعر والمخزون والصورة والتوفر لم تتغير.', 'Variant link updated. Price, stock, image, and availability were not changed.'),
      );
      setVariantDraft(null);
      await refresh();
    } catch {
      setError(t('تعذر حفظ الارتباط. تحقق من التصنيف ومن عدم تكرار SKU المصدر.', 'Could not save the link. Check that the categories match and the source SKU is unique.'));
    } finally {
      setBusy(false);
    }
  };

  const formatPrice = (price: number | null, currency: 'SYP' | null) => {
    if (price === null) return t('غير محدد', 'Not set');
    if (currency !== 'SYP') return t('العملة غير مؤكدة', 'Currency unverified');
    return `${new Intl.NumberFormat(isArabic ? 'ar-SY-u-nu-latn' : 'en').format(price)} ${t('ل.س', 'SYP')}`;
  };

  const renderInput = (
    label: string,
    value: string,
    onChangeText: (value: string) => void,
    testID: string,
    placeholder: string,
    autoCapitalize: 'none' | 'sentences' = 'sentences',
    maxLength = 180,
  ) => (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, { color: colors.foreground, textAlign: isArabic ? 'right' : 'left' }]}>
        {label}
      </Text>
      <TextInput
        accessibilityLabel={label}
        autoCapitalize={autoCapitalize}
        maxLength={maxLength}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.mutedForeground}
        style={[
          styles.input,
          {
            backgroundColor: colors.background,
            borderColor: colors.border,
            color: colors.foreground,
            textAlign: isArabic ? 'right' : 'left',
            writingDirection: textDirection,
          },
        ]}
        testID={testID}
        value={value}
      />
    </View>
  );

  const renderVariant = (
    product: AdminProductVariant,
    familyId: string | null,
  ) => (
    <View
      key={product.id}
      style={[
        styles.variantCard,
        { backgroundColor: colors.background, borderColor: colors.border },
      ]}
      testID={`admin-family-variant-${product.id}`}
    >
      <View style={[styles.variantHeading, { flexDirection: rowDirection }]}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.variantName, { color: colors.foreground, textAlign: isArabic ? 'right' : 'left', writingDirection: textDirection }]}>
            {isArabic ? product.nameAr : product.nameEn}
          </Text>
          <Text style={[styles.meta, { color: colors.mutedForeground, textAlign: isArabic ? 'right' : 'left' }]}>
            {product.slug} · {product.sizeLabelAr || product.sizeLabelEn || t('الحجم غير مسمّى', 'Size label not set')}
          </Text>
        </View>
        <Text style={[styles.statusBadge, { color: colors.foreground, backgroundColor: colors.secondary }]}>
          {product.status === 'published'
            ? t('منشور', 'Published')
            : product.status === 'archived'
              ? t('مؤرشف', 'Archived')
              : t('مسودة', 'Draft')}
        </Text>
      </View>
      <Text style={[styles.meta, { color: colors.mutedForeground, textAlign: isArabic ? 'right' : 'left' }]}>
        SKU: {product.sourceSku || t('غير محدد', 'Not set')} · {t('السعر', 'Price')}: {formatPrice(product.retailPrice, product.priceCurrency)} · {t('المخزون', 'Stock')}: {product.stockQuantity ?? t('غير محدد', 'Not set')} · {t('التوفر', 'Availability')}: {product.availability === 'available' ? t('متاح', 'Available') : t('غير متاح', 'Unavailable')}
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => beginVariantEdit(product, familyId)}
        style={[styles.outlineButton, { borderColor: colors.border, flexDirection: rowDirection }]}
        testID={`admin-family-edit-variant-${product.id}`}
      >
        <MaterialCommunityIcons name="pencil-outline" size={17} color={colors.primary} />
        <Text style={[styles.buttonText, { color: colors.foreground }]}>
          {t('تحرير تسمية الحجم وSKU', 'Edit size label and SKU')}
        </Text>
      </Pressable>
    </View>
  );

  const families = familiesQuery.data?.items ?? [];
  const unassignedProducts = (familiesQuery.data?.unassignedProducts ?? []).filter(
    (product) => {
      const query = unassignedSearch.trim().toLocaleLowerCase();
      return !query || `${product.nameAr} ${product.nameEn} ${product.slug}`.toLocaleLowerCase().includes(query);
    },
  );

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          {
            borderBottomColor: colors.border,
            paddingTop: topInset,
            flexDirection: rowDirection,
          },
        ]}
      >
        <Pressable
          accessibilityLabel={t('رجوع', 'Back')}
          accessibilityRole="button"
          onPress={() => router.back()}
          style={[styles.backButton, { backgroundColor: colors.card, borderColor: colors.border }]}
          testID="admin-product-families-back"
        >
          <MaterialCommunityIcons
            name={isArabic ? 'arrow-right' : 'arrow-left'}
            size={20}
            color={colors.foreground}
          />
        </Pressable>
        <Text accessibilityRole="header" style={[styles.headerTitle, { color: colors.foreground, writingDirection: textDirection }]}>
          {t('عائلات المنتجات والأحجام', 'Product families & sizes')}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      {!isSessionReady || (authenticated && accountQuery.isLoading) ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : !authenticated ? (
        <StateCard
          title={t('سجّل الدخول كمسؤول', 'Sign in as an administrator')}
          body={t('إدارة عائلات المنتجات متاحة للمسؤولين النشطين فقط.', 'Product family management is limited to active administrators.')}
          colors={colors}
          locale={locale}
          onSignIn={() => router.push({ pathname: '/login', params: { lang: locale, returnTo: 'admin-product-families' } } as never)}
        />
      ) : accountQuery.isError || !isAdmin ? (
        <StateCard
          title={t('صلاحية الإدارة مطلوبة', 'Administrator access required')}
          body={t('لا يمكن للعملاء أو الحسابات غير النشطة رؤية بيانات الإدارة.', 'Customers and inactive accounts cannot view admin data.')}
          colors={colors}
          locale={locale}
        />
      ) : familiesQuery.isLoading || categoriesQuery.isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} size="large" />
          <Text style={[styles.meta, { color: colors.mutedForeground }]}>
            {t('جارٍ تحميل العائلات والمنتجات', 'Loading families and products')}
          </Text>
        </View>
      ) : familiesQuery.isError || categoriesQuery.isError ? (
        <StateCard
          title={t('تعذر تحميل بيانات العائلات', 'Could not load family data')}
          body={t('لم يتم تغيير أي منتج. أعد المحاولة.', 'No product was changed. Try again.')}
          colors={colors}
          locale={locale}
          onRetry={() => void Promise.all([familiesQuery.refetch(), categoriesQuery.refetch()])}
        />
      ) : (
        <KeyboardAwareScrollViewCompat
          bottomOffset={88}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: bottomInset + 28 },
          ]}
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.notice, { backgroundColor: colors.secondary, borderColor: colors.border, flexDirection: rowDirection }]}>
            <MaterialCommunityIcons name="information-outline" size={19} color={colors.primary} />
            <Text style={[styles.meta, { flex: 1, color: colors.foreground, textAlign: isArabic ? 'right' : 'left', writingDirection: textDirection }]}>
              {t('كل حجم يظل منتجاً مستقلاً. هذه الشاشة تغيّر العائلة وSKU المصدر وتسميات الحجم فقط؛ لا تغيّر السعر أو المخزون أو الصورة أو التوفر، ولا تنشئ منتجات.', 'Each size remains a separate product. This screen changes only family, source SKU, and size labels; it does not change price, stock, image, availability, or create products.')}
            </Text>
          </View>

          {error ? (
            <Text accessibilityRole="alert" style={[styles.feedback, { color: colors.destructive, textAlign: isArabic ? 'right' : 'left', writingDirection: textDirection }]} testID="admin-product-families-error">
              {error}
            </Text>
          ) : null}
          {message ? (
            <Text accessibilityRole="alert" style={[styles.feedback, { color: colors.primary, textAlign: isArabic ? 'right' : 'left', writingDirection: textDirection }]} testID="admin-product-families-message">
              {message}
            </Text>
          ) : null}

          <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.sectionHeading, { flexDirection: rowDirection }]}>
              <MaterialCommunityIcons name="layers-outline" size={21} color={colors.primary} />
              <Text style={[styles.sectionTitle, { color: colors.foreground, writingDirection: textDirection }]}>
                {editingFamilyId ? t('تعديل عائلة', 'Edit family') : t('إنشاء عائلة', 'Create family')}
              </Text>
            </View>
            {renderInput(t('معرّف العائلة', 'Family slug'), familySlug, setFamilySlug, 'admin-family-slug', 'example-family', 'none', 140)}
            {renderInput(t('اسم العائلة بالعربية', 'Family name in Arabic'), familyNameAr, setFamilyNameAr, 'admin-family-name-ar', t('أدخل الاسم العربي', 'Enter Arabic name'))}
            {renderInput(t('اسم العائلة بالإنجليزية', 'Family name in English'), familyNameEn, setFamilyNameEn, 'admin-family-name-en', t('أدخل الاسم الإنجليزي', 'Enter English name'))}
            <Text style={[styles.fieldLabel, { color: colors.foreground, textAlign: isArabic ? 'right' : 'left' }]}>
              {t('التصنيف', 'Category')}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.chipRow, { flexDirection: rowDirection }]}>
              {(categoriesQuery.data?.items ?? []).map((category) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: categoryId === category.id }}
                  key={category.id}
                  onPress={() => setCategoryId(category.id)}
                  style={[
                    styles.categoryChip,
                    {
                      backgroundColor: categoryId === category.id ? colors.secondary : colors.background,
                      borderColor: categoryId === category.id ? colors.primary : colors.border,
                    },
                  ]}
                  testID={`admin-family-category-${category.slug}`}
                >
                  <Text style={[styles.buttonText, { color: colors.foreground }]}>
                    {isArabic ? category.nameAr : category.nameEn}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
            <View style={[styles.actionRow, { flexDirection: rowDirection }]}>
              <Pressable
                accessibilityRole="button"
                disabled={isWorking}
                onPress={() => void saveFamily()}
                style={[styles.primaryButton, { backgroundColor: colors.foreground, opacity: isWorking ? 0.6 : 1 }]}
                testID="admin-family-save"
              >
                {isWorking ? <ActivityIndicator color={colors.card} size="small" /> : null}
                <Text style={[styles.buttonText, { color: colors.card }]}>
                  {editingFamilyId ? t('حفظ التعديل', 'Save changes') : t('إنشاء العائلة', 'Create family')}
                </Text>
              </Pressable>
              {editingFamilyId ? (
                <Pressable
                  accessibilityRole="button"
                  disabled={isWorking}
                  onPress={resetFamilyForm}
                  style={[styles.outlineButton, { borderColor: colors.border }]}
                  testID="admin-family-cancel-edit"
                >
                  <Text style={[styles.buttonText, { color: colors.foreground }]}>{t('إلغاء', 'Cancel')}</Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          {variantDraft ? (
            <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={[styles.sectionHeading, { flexDirection: rowDirection }]}>
                <MaterialCommunityIcons name="package-variant" size={21} color={colors.primary} />
                <Text style={[styles.sectionTitle, { color: colors.foreground, writingDirection: textDirection }]}>
                  {t('ربط منتج موجود بالحجم', 'Link an existing product variant')}
                </Text>
              </View>
              <Text style={[styles.meta, { color: colors.mutedForeground, writingDirection: textDirection }]}>
                {t('اختر المنتج والعائلة، ثم أضف SKU المصدر وتسميتي الحجم. تبقى بيانات المنتج الأخرى كما هي.', 'Choose the product and family, then enter source SKU and both size labels. Other product data stays unchanged.')}
              </Text>
              <Text style={[styles.fieldLabel, { color: colors.foreground, textAlign: isArabic ? 'right' : 'left' }]}>
                {t('العائلة', 'Family')}
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.chipRow, { flexDirection: rowDirection }]}>
                {families.map((family) => (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: variantDraft.familyId === family.id }}
                    key={family.id}
                    onPress={() => setVariantDraft((current) => current ? { ...current, familyId: family.id } : current)}
                    style={[
                      styles.categoryChip,
                      {
                        backgroundColor: variantDraft.familyId === family.id ? colors.secondary : colors.background,
                        borderColor: variantDraft.familyId === family.id ? colors.primary : colors.border,
                      },
                    ]}
                    testID={`admin-variant-family-${family.id}`}
                  >
                    <Text style={[styles.buttonText, { color: colors.foreground }]}>
                      {isArabic ? family.nameAr : family.nameEn}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
              {renderInput(t('SKU المصدر', 'Source SKU'), variantDraft.sourceSku, (sourceSku) => setVariantDraft((current) => current ? { ...current, sourceSku } : current), 'admin-variant-source-sku', t('أدخل SKU', 'Enter SKU'), 'none', 120)}
              {renderInput(t('تسمية الحجم بالعربية', 'Size label in Arabic'), variantDraft.sizeLabelAr, (sizeLabelAr) => setVariantDraft((current) => current ? { ...current, sizeLabelAr } : current), 'admin-variant-size-ar', t('مثال: عبوة 250 غ', 'Example: 250 g jar'), 'sentences', 120)}
              {renderInput(t('تسمية الحجم بالإنجليزية', 'Size label in English'), variantDraft.sizeLabelEn, (sizeLabelEn) => setVariantDraft((current) => current ? { ...current, sizeLabelEn } : current), 'admin-variant-size-en', t('مثال: 250 g jar', 'Example: 250 g jar'), 'sentences', 120)}
              <View style={[styles.actionRow, { flexDirection: rowDirection }]}>
                <Pressable
                  accessibilityRole="button"
                  disabled={isWorking || !variantDraft.familyId}
                  onPress={() => void saveVariant()}
                  style={[styles.primaryButton, { backgroundColor: colors.foreground, opacity: isWorking || !variantDraft.familyId ? 0.55 : 1 }]}
                  testID="admin-variant-save"
                >
                  {isWorking ? <ActivityIndicator color={colors.card} size="small" /> : null}
                  <Text style={[styles.buttonText, { color: colors.card }]}>{t('حفظ ارتباط الحجم', 'Save variant link')}</Text>
                </Pressable>
                {families.some((family) => family.id === variantDraft.familyId) ? (
                  <Pressable
                    accessibilityRole="button"
                    disabled={isWorking}
                    onPress={() => void saveVariant(null)}
                    style={[styles.outlineButton, { borderColor: colors.border }]}
                    testID="admin-variant-unlink"
                  >
                    <Text style={[styles.buttonText, { color: colors.foreground }]}>{t('فصل العائلة', 'Unlink family')}</Text>
                  </Pressable>
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  disabled={isWorking}
                  onPress={() => setVariantDraft(null)}
                  style={[styles.outlineButton, { borderColor: colors.border }]}
                  testID="admin-variant-cancel"
                >
                  <Text style={[styles.buttonText, { color: colors.foreground }]}>{t('إلغاء', 'Cancel')}</Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          <View style={styles.sectionIntro}>
            <Text style={[styles.sectionTitle, { color: colors.foreground, writingDirection: textDirection }]}>
              {t('العائلات الحالية', 'Current families')}
            </Text>
            <Text style={[styles.meta, { color: colors.mutedForeground, writingDirection: textDirection }]}>
              {t('لا يؤثر تعديل اسم العائلة على أسعار أو مخزون كل منتج تابع لها.', 'Changing a family does not alter any variant price or stock.')}
            </Text>
          </View>
          {families.length === 0 ? (
            <View style={[styles.emptyState, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <MaterialCommunityIcons name="layers-outline" size={28} color={colors.primary} />
              <Text style={[styles.variantName, { color: colors.foreground, textAlign: 'center' }]}>
                {t('لا توجد عائلات بعد', 'No product families yet')}
              </Text>
              <Text style={[styles.meta, { color: colors.mutedForeground, textAlign: 'center' }]}>
                {t('إنشاء العائلة لا يستورد الكتالوج ولا ينشئ منتجات.', 'Creating a family does not import the catalog or create products.')}
              </Text>
            </View>
          ) : families.map((family) => (
            <View key={family.id} style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]} testID={`admin-product-family-${family.id}`}>
              <View style={[styles.sectionHeading, { flexDirection: rowDirection }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.sectionTitle, { color: colors.foreground, writingDirection: textDirection }]}>
                    {isArabic ? family.nameAr : family.nameEn}
                  </Text>
                  <Text style={[styles.meta, { color: colors.mutedForeground }]}>{family.slug} · {isArabic ? family.categoryNameAr : family.categoryNameEn}</Text>
                </View>
                <Pressable
                  accessibilityLabel={t('تعديل العائلة', 'Edit family')}
                  accessibilityRole="button"
                  onPress={() => editFamily(family)}
                  style={styles.iconButton}
                  testID={`admin-family-edit-${family.id}`}
                >
                  <MaterialCommunityIcons name="pencil-outline" size={18} color={colors.primary} />
                </Pressable>
              </View>
              {family.variants.length === 0 ? (
                <Text style={[styles.meta, { color: colors.mutedForeground, writingDirection: textDirection }]}>
                  {t('لا توجد منتجات مرتبطة بهذه العائلة.', 'No products are linked to this family.')}
                </Text>
              ) : family.variants.map((variant) => renderVariant(variant, family.id))}
            </View>
          ))}

          <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.sectionHeading, { flexDirection: rowDirection }]}>
              <MaterialCommunityIcons name="link-variant" size={21} color={colors.primary} />
              <Text style={[styles.sectionTitle, { color: colors.foreground, writingDirection: textDirection }]}>
                {t('ربط منتج موجود بعائلة', 'Link an existing product')}
              </Text>
            </View>
            <Text style={[styles.meta, { color: colors.mutedForeground, writingDirection: textDirection }]}>
              {t('اختر منتجاً موجوداً فقط. لن ينشئ هذا الإجراء منتجاً أو يغيّر بياناته التجارية.', 'Choose an existing product only. This action will not create a product or change its commercial data.')}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: showUnassigned }}
              onPress={() => setShowUnassigned((value) => !value)}
              style={[styles.outlineButton, { borderColor: colors.border, flexDirection: rowDirection }]}
              testID="admin-unassigned-toggle"
            >
              <MaterialCommunityIcons name={showUnassigned ? 'chevron-up' : 'chevron-down'} size={19} color={colors.primary} />
              <Text style={[styles.buttonText, { color: colors.foreground }]}>
                {showUnassigned
                  ? t('إخفاء المنتجات غير المرتبطة', 'Hide unlinked products')
                  : t(`عرض المنتجات غير المرتبطة (${unassignedProducts.length})`, `Show unlinked products (${unassignedProducts.length})`)}
              </Text>
            </Pressable>
            {showUnassigned ? (
              <>
                {renderInput(t('بحث عن منتج', 'Search products'), unassignedSearch, setUnassignedSearch, 'admin-unassigned-search', t('الاسم أو المعرّف', 'Name or slug'))}
                {unassignedProducts.length === 0 ? (
                  <Text style={[styles.meta, { color: colors.mutedForeground, textAlign: isArabic ? 'right' : 'left' }]}>
                    {t('لا توجد منتجات مطابقة.', 'No matching products.')}
                  </Text>
                ) : unassignedProducts.map((product) => (
                  <View key={product.id} style={[styles.unassignedRow, { borderBottomColor: colors.border, flexDirection: rowDirection }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.variantName, { color: colors.foreground, textAlign: isArabic ? 'right' : 'left', writingDirection: textDirection }]}>
                        {isArabic ? product.nameAr : product.nameEn}
                      </Text>
                      <Text style={[styles.meta, { color: colors.mutedForeground, textAlign: isArabic ? 'right' : 'left' }]}>
                        {product.slug} · {t('السعر', 'Price')}: {formatPrice(product.retailPrice, product.priceCurrency)} · {t('المخزون', 'Stock')}: {product.stockQuantity ?? t('غير محدد', 'Not set')}
                      </Text>
                    </View>
                    <Pressable
                      accessibilityLabel={t('ربط المنتج بعائلة', 'Link product to a family')}
                      accessibilityRole="button"
                      disabled={families.length === 0}
                      onPress={() => beginVariantEdit(product, null)}
                      style={[styles.iconButton, { opacity: families.length === 0 ? 0.5 : 1 }]}
                      testID={`admin-link-product-${product.id}`}
                    >
                      <MaterialCommunityIcons name="link-variant" size={19} color={colors.primary} />
                    </Pressable>
                  </View>
                ))}
              </>
            ) : null}
          </View>
        </KeyboardAwareScrollViewCompat>
      )}
    </View>
  );
}

function StateCard({
  title,
  body,
  colors,
  locale,
  onSignIn,
  onRetry,
}: {
  title: string;
  body: string;
  colors: ReturnType<typeof useOnboardingColors>;
  locale: 'ar' | 'en';
  onSignIn?: () => void;
  onRetry?: () => void;
}) {
  const t = (ar: string, en: string) => (locale === 'ar' ? ar : en);
  return (
    <View style={styles.center}>
      <View style={[styles.stateCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <MaterialCommunityIcons name="shield-lock-outline" size={28} color={colors.primary} />
        <Text style={[styles.sectionTitle, { color: colors.foreground, textAlign: 'center' }]}>{title}</Text>
        <Text style={[styles.meta, { color: colors.mutedForeground, textAlign: 'center' }]}>{body}</Text>
        {onSignIn ? (
          <Pressable accessibilityRole="button" onPress={onSignIn} style={[styles.primaryButton, { backgroundColor: colors.foreground }]} testID="admin-product-families-sign-in">
            <Text style={[styles.buttonText, { color: colors.card }]}>{t('تسجيل الدخول', 'Sign in')}</Text>
          </Pressable>
        ) : null}
        {onRetry ? (
          <Pressable accessibilityRole="button" onPress={onRetry} style={[styles.outlineButton, { borderColor: colors.border }]} testID="admin-product-families-retry">
            <Text style={[styles.buttonText, { color: colors.foreground }]}>{t('إعادة المحاولة', 'Retry')}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    minHeight: 60,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSpacer: { width: 38, height: 38 },
  headerTitle: { flex: 1, fontFamily: 'ElMessiri_700Bold', fontSize: 15, textAlign: 'center' },
  content: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    paddingHorizontal: 18,
    paddingTop: 18,
    gap: 14,
  },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  stateCard: {
    width: '100%',
    maxWidth: 480,
    alignItems: 'center',
    gap: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 20,
    padding: 22,
  },
  emptyState: { alignItems: 'center', borderWidth: StyleSheet.hairlineWidth, borderRadius: 20, padding: 24, gap: 10 },
  notice: { alignItems: 'flex-start', gap: 10, borderWidth: StyleSheet.hairlineWidth, borderRadius: 16, padding: 14 },
  sectionCard: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 20, padding: 16, gap: 12 },
  sectionIntro: { gap: 4, paddingTop: 4 },
  sectionHeading: { alignItems: 'center', gap: 9 },
  sectionTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 16 },
  field: { gap: 5 },
  fieldLabel: { fontFamily: 'Cairo_600SemiBold', fontSize: 12 },
  input: { minHeight: 46, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, fontFamily: 'Cairo_400Regular', fontSize: 13 },
  chipRow: { gap: 8, paddingVertical: 4 },
  categoryChip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 13, paddingVertical: 9 },
  actionRow: { gap: 9, flexWrap: 'wrap' },
  primaryButton: { minHeight: 44, borderRadius: 13, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 7, flexGrow: 1 },
  outlineButton: { minHeight: 42, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 7 },
  buttonText: { fontFamily: 'Cairo_600SemiBold', fontSize: 12, textAlign: 'center' },
  feedback: { fontFamily: 'Cairo_500Medium', fontSize: 12, lineHeight: 20 },
  meta: { fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 19 },
  variantCard: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 15, padding: 12, gap: 9 },
  variantHeading: { alignItems: 'center', gap: 8 },
  variantName: { fontFamily: 'Cairo_600SemiBold', fontSize: 13 },
  statusBadge: { fontFamily: 'Cairo_600SemiBold', fontSize: 10, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 5 },
  iconButton: { minWidth: 40, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  unassignedRow: { alignItems: 'center', gap: 8, borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: 9 },
});
