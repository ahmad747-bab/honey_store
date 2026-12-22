import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type {
  CreateDeliveryAddressRequest,
  DeliveryAddress,
  UpdateDeliveryAddressRequest,
} from '@workspace/api-client-react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { CheckoutAddressFormModal } from '@/components/CheckoutAddressFormModal';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';

type AddressFormValue = CreateDeliveryAddressRequest | UpdateDeliveryAddressRequest;

type Props = {
  locale: 'ar' | 'en';
  authenticated: boolean;
  isLoading: boolean;
  addresses: DeliveryAddress[];
  selectedAddressId: string | null;
  editingAddress: DeliveryAddress | null;
  isSaving: boolean;
  error: string | null;
  formError: string | null;
  onBack: () => void;
  onRetry: () => void;
  onSignIn: () => void;
  onSelectAddress: (addressId: string) => void;
  onEditAddress: (address: DeliveryAddress) => void;
  onCancelEdit: () => void;
  onDeleteAddress: (address: DeliveryAddress) => void;
  onSaveAddress: (value: AddressFormValue) => void;
  onContinue: () => void;
};

const copy = {
  ar: {
    title: 'عنوان التوصيل',
    saved: 'العناوين المحفوظة',
    add: 'إضافة عنوان جديد',
    empty: 'لا توجد عناوين محفوظة',
    emptyNote: 'أضف عنوانًا حقيقيًا للمتابعة. لن نضيف بيانات افتراضية.',
    signIn: 'سجّل الدخول لإدارة عناوينك',
    signInNote: 'تُحفظ عناوين التوصيل على حسابك فقط.',
    retry: 'إعادة المحاولة',
    loadError: 'تعذر تحميل العناوين المحفوظة.',
    default: 'افتراضي',
    address: 'عنوان التوصيل',
    home: 'المنزل',
    work: 'العمل',
    other: 'أخرى',
    edit: 'تعديل',
    delete: 'حذف',
    cancelEdit: 'إلغاء التعديل',
    continue: 'المتابعة بهذا العنوان',
    deleteTitle: 'حذف العنوان',
    deleteConfirm: 'هل تريد حذف عنوان التوصيل هذا؟',
    cancel: 'إلغاء',
    deleteAction: 'حذف',
    deleteError: 'تعذر حذف العنوان',
  },
  en: {
    title: 'Delivery address',
    saved: 'Saved addresses',
    add: 'Add a new address',
    empty: 'No saved addresses',
    emptyNote: 'Add a real address to continue. No sample address is added.',
    signIn: 'Sign in to manage your addresses',
    signInNote: 'Delivery addresses are saved to your account only.',
    retry: 'Try again',
    loadError: 'Saved addresses could not be loaded.',
    default: 'Default',
    address: 'Delivery address',
    home: 'Home',
    work: 'Work',
    other: 'Other',
    edit: 'Edit',
    delete: 'Delete',
    cancelEdit: 'Cancel editing',
    continue: 'Continue with this address',
    deleteTitle: 'Delete address',
    deleteConfirm: 'Delete this delivery address?',
    cancel: 'Cancel',
    deleteAction: 'Delete',
    deleteError: 'Address could not be deleted',
  },
} as const;

export function DeliveryAddressScreenView({
  locale,
  authenticated,
  isLoading,
  addresses,
  selectedAddressId,
  editingAddress,
  isSaving,
  error,
  formError,
  onBack,
  onRetry,
  onSignIn,
  onSelectAddress,
  onEditAddress,
  onCancelEdit,
  onDeleteAddress,
  onSaveAddress,
  onContinue,
}: Props) {
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const isArabic = locale === 'ar';
  const direction = isArabic ? 'row-reverse' : 'row';
  const textDirection = isArabic ? 'rtl' : 'ltr';
  const text = copy[locale];
  const topInset = Platform.OS === 'web' ? 67 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : Math.max(insets.bottom, 12);

  const displayLabel = (label: string | null) => {
    if (label === 'home') return text.home;
    if (label === 'work') return text.work;
    if (label === 'other') return text.other;
    return label?.trim() || text.address;
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          {
            borderBottomColor: colors.border,
            paddingTop: topInset,
            flexDirection: direction,
          },
        ]}
      >
        <Pressable
          accessibilityLabel={isArabic ? 'رجوع' : 'Back'}
          accessibilityRole="button"
          onPress={onBack}
          style={[styles.headerButton, { backgroundColor: colors.card, borderColor: colors.border }]}
          testID="delivery-address-back"
        >
          <MaterialCommunityIcons
            name={isArabic ? 'arrow-right' : 'arrow-left'}
            size={20}
            color={colors.foreground}
          />
        </Pressable>
        <Text
          accessibilityRole="header"
          style={[
            styles.headerTitle,
            { color: colors.foreground, writingDirection: textDirection },
          ]}
        >
          {text.title}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      {isLoading ? (
        <View style={styles.stateWrap} accessibilityRole="progressbar">
          <ActivityIndicator color={colors.primary} size="large" />
          <Text style={[styles.stateText, { color: colors.mutedForeground }]}>
            {isArabic ? 'جارٍ تحميل العناوين' : 'Loading addresses'}
          </Text>
        </View>
      ) : (
        <>
          <KeyboardAwareScrollViewCompat
            contentContainerStyle={[
              styles.content,
              { paddingBottom: authenticated && selectedAddressId ? 110 : bottomInset + 24 },
            ]}
            bottomOffset={96}
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {!authenticated ? (
              <View style={[styles.guestCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={[styles.guestIcon, { backgroundColor: colors.secondary }]}>
                  <MaterialCommunityIcons name="account-lock-outline" size={24} color={colors.primary} />
                </View>
                <Text style={[styles.sectionTitle, { color: colors.foreground, writingDirection: textDirection }]}>
                  {text.signIn}
                </Text>
                <Text style={[styles.helperText, { color: colors.mutedForeground, writingDirection: textDirection }]}>
                  {text.signInNote}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={onSignIn}
                  style={[styles.primaryButton, { backgroundColor: colors.foreground }]}
                  testID="delivery-address-sign-in"
                >
                  <Text style={[styles.primaryButtonText, { color: colors.card }]}>
                    {isArabic ? 'تسجيل الدخول' : 'Sign in'}
                  </Text>
                </Pressable>
              </View>
            ) : (
              <>
                <View style={[styles.sectionHeading, { flexDirection: direction }]}>
                  <Text style={[styles.sectionTitle, { color: colors.foreground, writingDirection: textDirection }]}>
                    {text.saved}
                  </Text>
                  <Text style={[styles.countText, { color: colors.mutedForeground }]}>
                    {addresses.length}
                  </Text>
                </View>

                {error ? (
                  <View style={[styles.errorCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <MaterialCommunityIcons name="cloud-alert-outline" size={20} color={colors.primary} />
                    <Text style={[styles.helperText, { color: colors.foreground, flex: 1, writingDirection: textDirection }]}>
                      {error || text.loadError}
                    </Text>
                    <Pressable accessibilityRole="button" onPress={onRetry} testID="delivery-address-retry">
                      <Text style={[styles.textAction, { color: colors.link }]}>{text.retry}</Text>
                    </Pressable>
                  </View>
                ) : null}

                {addresses.length === 0 ? (
                  <View style={[styles.emptyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <View style={[styles.emptyIcon, { backgroundColor: colors.secondary }]}>
                      <MaterialCommunityIcons name="map-marker-plus-outline" size={23} color={colors.primary} />
                    </View>
                    <Text style={[styles.emptyTitle, { color: colors.foreground, writingDirection: textDirection }]}>
                      {text.empty}
                    </Text>
                    <Text style={[styles.helperText, { color: colors.mutedForeground, textAlign: 'center', writingDirection: textDirection }]}>
                      {text.emptyNote}
                    </Text>
                  </View>
                ) : (
                  <View style={styles.addressList}>
                    {addresses.map((address) => {
                      const selected = selectedAddressId === address.id;
                      const city = isArabic ? address.cityAr : address.cityEn;
                      return (
                        <View
                          key={address.id}
                          style={[
                            styles.addressCard,
                            {
                              backgroundColor: colors.card,
                              borderColor: selected ? colors.primary : colors.border,
                            },
                          ]}
                        >
                          <Pressable
                            accessibilityRole="button"
                            accessibilityState={{ selected }}
                            onPress={() => onSelectAddress(address.id)}
                            style={[styles.addressMain, { flexDirection: direction }]}
                            testID={`delivery-address-select-${address.id}`}
                          >
                            <View style={styles.addressCopy}>
                              <View style={[styles.addressTitleRow, { flexDirection: direction }]}>
                                <Text
                                  style={[
                                    styles.addressTitle,
                                    { color: colors.foreground, writingDirection: textDirection },
                                  ]}
                                >
                                  {displayLabel(address.addressLabel)} — {city}
                                </Text>
                                {address.isDefault ? (
                                  <View style={[styles.defaultBadge, { backgroundColor: colors.secondary }]}>
                                    <Text style={[styles.defaultBadgeText, { color: colors.foreground }]}>
                                      {text.default}
                                    </Text>
                                  </View>
                                ) : null}
                              </View>
                              <Text style={[styles.addressMeta, { color: colors.mutedForeground, writingDirection: textDirection }]}>
                                {address.area} · {address.street}
                              </Text>
                              {address.buildingApartment || address.details ? (
                                <Text style={[styles.addressMeta, { color: colors.mutedForeground, writingDirection: textDirection }]}>
                                  {address.buildingApartment || address.details}
                                </Text>
                              ) : null}
                              {address.instructions ? (
                                <Text style={[styles.addressMeta, { color: colors.mutedForeground, writingDirection: textDirection }]}>
                                  {address.instructions}
                                </Text>
                              ) : null}
                              <Text style={[styles.addressMeta, { color: colors.mutedForeground, writingDirection: textDirection }]}>
                                {address.recipientName} · {address.phone}
                              </Text>
                            </View>
                            <View
                              style={[
                                styles.selectedIndicator,
                                {
                                  backgroundColor: selected ? colors.primary : 'transparent',
                                  borderColor: selected ? colors.primary : colors.border,
                                },
                              ]}
                            >
                              {selected ? (
                                <MaterialCommunityIcons name="check" size={14} color={colors.primaryForeground} />
                              ) : null}
                            </View>
                          </Pressable>
                          <View style={[styles.addressActions, { flexDirection: direction, borderTopColor: colors.border }]}>
                            <Pressable
                              accessibilityLabel={text.edit}
                              accessibilityRole="button"
                              onPress={() => onEditAddress(address)}
                              style={styles.actionButton}
                              testID={`delivery-address-edit-${address.id}`}
                            >
                              <MaterialCommunityIcons name="pencil-outline" size={17} color={colors.primary} />
                              <Text style={[styles.actionText, { color: colors.foreground }]}>{text.edit}</Text>
                            </Pressable>
                            <Pressable
                              accessibilityLabel={text.delete}
                              accessibilityRole="button"
                              onPress={() => onDeleteAddress(address)}
                              style={styles.actionButton}
                              testID={`delivery-address-delete-${address.id}`}
                            >
                              <MaterialCommunityIcons name="delete-outline" size={17} color={colors.destructive} />
                              <Text style={[styles.actionText, { color: colors.destructive }]}>{text.delete}</Text>
                            </Pressable>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                )}

                {editingAddress ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={onCancelEdit}
                    style={styles.cancelEdit}
                    testID="delivery-address-cancel-edit"
                  >
                    <Text style={[styles.textAction, { color: colors.link }]}>{text.cancelEdit}</Text>
                  </Pressable>
                ) : null}

                <CheckoutAddressFormModal
                  address={editingAddress}
                  error={formError}
                  inline
                  isSaving={isSaving}
                  locale={locale}
                  onClose={onCancelEdit}
                  onSave={onSaveAddress}
                  visible
                />
              </>
            )}
          </KeyboardAwareScrollViewCompat>

          {authenticated && selectedAddressId ? (
            <View
              style={[
                styles.footer,
                {
                  backgroundColor: colors.card,
                  borderTopColor: colors.border,
                  paddingBottom: bottomInset,
                },
              ]}
            >
              <Pressable
                accessibilityRole="button"
                onPress={onContinue}
                style={[styles.primaryButton, { backgroundColor: colors.foreground }]}
                testID="delivery-address-continue"
              >
                <MaterialCommunityIcons
                  name={isArabic ? 'arrow-left' : 'arrow-right'}
                  size={18}
                  color={colors.card}
                />
                <Text style={[styles.primaryButtonText, { color: colors.card }]}>
                  {text.continue}
                </Text>
              </Pressable>
            </View>
          ) : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    minHeight: 60,
    paddingHorizontal: 20,
    paddingBottom: 10,
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerButton: {
    width: 38,
    height: 38,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { flex: 1, textAlign: 'center', fontFamily: 'ElMessiri_700Bold', fontSize: 17 },
  headerSpacer: { width: 38, height: 38 },
  stateWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 28 },
  stateText: { fontFamily: 'Cairo_400Regular', fontSize: 13, textAlign: 'center' },
  content: { paddingHorizontal: 20, paddingTop: 18, gap: 15 },
  sectionHeading: { alignItems: 'center', justifyContent: 'space-between', marginBottom: -4 },
  sectionTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 15 },
  countText: { fontFamily: 'Cairo_500Medium', fontSize: 12 },
  addressList: { gap: 12 },
  addressCard: { borderWidth: 1.5, borderRadius: 20, overflow: 'hidden' },
  addressMain: { minHeight: 88, alignItems: 'center', gap: 12, paddingHorizontal: 15, paddingVertical: 13 },
  addressCopy: { flex: 1, gap: 5 },
  addressTitleRow: { alignItems: 'center', gap: 7, flexWrap: 'wrap' },
  addressTitle: { fontFamily: 'Cairo_600SemiBold', fontSize: 14 },
  addressMeta: { fontFamily: 'Cairo_400Regular', fontSize: 11, lineHeight: 16 },
  defaultBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12 },
  defaultBadgeText: { fontFamily: 'Cairo_500Medium', fontSize: 9 },
  selectedIndicator: { width: 22, height: 22, borderWidth: 1.5, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  addressActions: { minHeight: 42, borderTopWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'flex-start', gap: 22, paddingHorizontal: 15 },
  actionButton: { minHeight: 40, alignItems: 'center', flexDirection: 'row', gap: 6 },
  actionText: { fontFamily: 'Cairo_500Medium', fontSize: 11 },
  emptyCard: { minHeight: 162, borderWidth: StyleSheet.hairlineWidth, borderRadius: 20, alignItems: 'center', justifyContent: 'center', padding: 20, gap: 9 },
  emptyIcon: { width: 44, height: 44, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontFamily: 'Cairo_600SemiBold', fontSize: 14 },
  helperText: { fontFamily: 'Cairo_400Regular', fontSize: 11, lineHeight: 17 },
  cancelEdit: { alignSelf: 'flex-start', marginTop: -5 },
  textAction: { fontFamily: 'Cairo_600SemiBold', fontSize: 11 },
  errorCard: { minHeight: 52, borderWidth: StyleSheet.hairlineWidth, borderRadius: 14, padding: 11, alignItems: 'center', flexDirection: 'row', gap: 8 },
  guestCard: { minHeight: 240, borderWidth: StyleSheet.hairlineWidth, borderRadius: 22, alignItems: 'center', justifyContent: 'center', padding: 22, gap: 12 },
  guestIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  primaryButton: { minHeight: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, paddingHorizontal: 16 },
  primaryButtonText: { fontFamily: 'Cairo_700Bold', fontSize: 13 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 20, paddingTop: 10 },
});
