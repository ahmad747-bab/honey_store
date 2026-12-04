import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type {
  CreateDeliveryAddressRequest,
  DeliveryAddress,
  UpdateDeliveryAddressRequest,
} from '@workspace/api-client-react';
import { SYRIAN_CITIES } from '@workspace/api-client-react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';

type AddressFormValue = CreateDeliveryAddressRequest | UpdateDeliveryAddressRequest;

type Props = {
  visible: boolean;
  locale: 'ar' | 'en';
  address?: DeliveryAddress | null;
  isSaving: boolean;
  error?: string | null;
  onClose: () => void;
  onSave: (value: AddressFormValue) => void;
};

const labels = {
  ar: {
    add: 'إضافة عنوان توصيل',
    edit: 'تعديل عنوان التوصيل',
    close: 'إغلاق',
    recipient: 'اسم المستلم',
    phone: 'رقم الجوال',
    city: 'المدينة',
    chooseCity: 'اختر المدينة',
    area: 'المنطقة',
    street: 'الشارع أو العنوان',
    details: 'تفاصيل إضافية (اختياري)',
    default: 'تعيين كعنوان افتراضي',
    save: 'حفظ العنوان',
    saving: 'جارٍ الحفظ',
    cancel: 'إلغاء',
  },
  en: {
    add: 'Add delivery address',
    edit: 'Edit delivery address',
    close: 'Close',
    recipient: 'Recipient name',
    phone: 'Phone number',
    city: 'City',
    chooseCity: 'Choose a city',
    area: 'Area',
    street: 'Street or address',
    details: 'Additional details (optional)',
    default: 'Set as default address',
    save: 'Save address',
    saving: 'Saving',
    cancel: 'Cancel',
  },
} as const;

export function CheckoutAddressFormModal({
  visible,
  locale,
  address = null,
  isSaving,
  error = null,
  onClose,
  onSave,
}: Props) {
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const isArabic = locale === 'ar';
  const text = labels[locale];
  const [recipientName, setRecipientName] = useState('');
  const [phone, setPhone] = useState('');
  const [cityCode, setCityCode] = useState<DeliveryAddress['cityCode'] | null>(null);
  const [area, setArea] = useState('');
  const [street, setStreet] = useState('');
  const [details, setDetails] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [showCities, setShowCities] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setRecipientName(address?.recipientName ?? '');
    setPhone(address?.phone ?? '');
    setCityCode(address?.cityCode ?? null);
    setArea(address?.area ?? '');
    setStreet(address?.street ?? '');
    setDetails(address?.details ?? '');
    setIsDefault(address?.isDefault ?? false);
    setShowCities(false);
  }, [address, visible]);

  const selectedCity = SYRIAN_CITIES.find((city) => city.code === cityCode);
  const direction = isArabic ? 'row-reverse' : 'row';
  const inputDirection = isArabic ? 'rtl' : 'ltr';

  const save = () => {
    if (!cityCode) return;
    onSave({
      recipientName: recipientName.trim(),
      phone: phone.trim(),
      cityCode,
      area: area.trim(),
      street: street.trim(),
      details: details.trim() || null,
      isDefault,
    });
  };

  const field = (
    title: string,
    value: string,
    onChangeText: (next: string) => void,
    accessibilityLabel: string,
    options: { phone?: boolean; multiline?: boolean } = {},
  ) => (
    <View style={styles.field}>
      <Text
        style={[
          styles.fieldLabel,
          { color: colors.foreground, writingDirection: inputDirection },
        ]}
      >
        {title}
      </Text>
      <TextInput
        accessibilityLabel={accessibilityLabel}
        autoCapitalize={options.phone ? 'none' : 'words'}
        keyboardType={options.phone ? 'phone-pad' : 'default'}
        multiline={options.multiline}
        onChangeText={onChangeText}
        placeholder={title}
        placeholderTextColor={colors.mutedForeground}
        style={[
          styles.input,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            color: colors.foreground,
            minHeight: options.multiline ? 82 : 48,
            textAlign: isArabic ? 'right' : 'left',
            writingDirection: inputDirection,
          },
        ]}
        value={value}
      />
    </View>
  );

  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
      transparent
      visible={visible}
    >
      <View style={[styles.scrim, { backgroundColor: 'rgba(24, 17, 11, 0.35)' }]}>
        <View
          style={[
            styles.panel,
            {
              backgroundColor: colors.background,
              paddingTop: Math.max(insets.top, 10),
              paddingBottom: Math.max(insets.bottom, 14),
            },
          ]}
        >
          <View
            style={[
              styles.header,
              { borderBottomColor: colors.border, flexDirection: direction },
            ]}
          >
            <Pressable
              accessibilityLabel={text.close}
              accessibilityRole="button"
              hitSlop={8}
              onPress={onClose}
              style={[styles.closeButton, { borderColor: colors.border, backgroundColor: colors.card }]}
            >
              <MaterialCommunityIcons name="close" size={20} color={colors.foreground} />
            </Pressable>
            <Text
              accessibilityRole="header"
              style={[
                styles.title,
                { color: colors.foreground, writingDirection: inputDirection },
              ]}
            >
              {address ? text.edit : text.add}
            </Text>
            <View style={styles.headerSpacer} />
          </View>

          <KeyboardAwareScrollViewCompat
            bottomOffset={72}
            contentContainerStyle={styles.formContent}
            keyboardDismissMode="interactive"
            showsVerticalScrollIndicator={false}
          >
            {field(text.recipient, recipientName, setRecipientName, text.recipient)}
            {field(text.phone, phone, setPhone, text.phone, { phone: true })}
            <View style={styles.field}>
              <Text
                style={[
                  styles.fieldLabel,
                  { color: colors.foreground, writingDirection: inputDirection },
                ]}
              >
                {text.city}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={selectedCity ? (isArabic ? selectedCity.ar : selectedCity.en) : text.chooseCity}
                onPress={() => setShowCities((current) => !current)}
                style={[
                  styles.cityButton,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    flexDirection: direction,
                  },
                ]}
              >
                <MaterialCommunityIcons name="chevron-down" size={19} color={colors.mutedForeground} />
                <Text
                  style={[
                    styles.cityValue,
                    {
                      color: selectedCity ? colors.foreground : colors.mutedForeground,
                      writingDirection: inputDirection,
                    },
                  ]}
                >
                  {selectedCity ? (isArabic ? selectedCity.ar : selectedCity.en) : text.chooseCity}
                </Text>
              </Pressable>
              {showCities ? (
                <ScrollView
                  style={[styles.cityList, { borderColor: colors.border, backgroundColor: colors.card }]}
                  nestedScrollEnabled
                >
                  {SYRIAN_CITIES.map((city) => (
                    <Pressable
                      accessibilityRole="button"
                      key={city.code}
                      onPress={() => {
                        setCityCode(city.code);
                        setShowCities(false);
                      }}
                      style={[styles.cityOption, { borderBottomColor: colors.border }]}
                    >
                      <Text
                        style={[
                          styles.cityOptionText,
                          {
                            color: colors.foreground,
                            textAlign: isArabic ? 'right' : 'left',
                            writingDirection: inputDirection,
                          },
                        ]}
                      >
                        {isArabic ? city.ar : city.en}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              ) : null}
            </View>
            {field(text.area, area, setArea, text.area)}
            {field(text.street, street, setStreet, text.street)}
            {field(text.details, details, setDetails, text.details, { multiline: true })}

            <View
              style={[
                styles.defaultRow,
                { backgroundColor: colors.card, borderColor: colors.border, flexDirection: direction },
              ]}
            >
              <Text
                style={[
                  styles.defaultLabel,
                  { color: colors.foreground, writingDirection: inputDirection },
                ]}
              >
                {text.default}
              </Text>
              <Switch
                accessibilityLabel={text.default}
                onValueChange={setIsDefault}
                thumbColor={isDefault ? colors.primary : undefined}
                trackColor={{ false: colors.border, true: colors.accent }}
                value={isDefault}
              />
            </View>

            {error ? (
              <View style={[styles.errorBox, { backgroundColor: colors.secondary }]}>
                <MaterialCommunityIcons name="alert-circle-outline" size={17} color={colors.primary} />
                <Text
                  style={[
                    styles.errorText,
                    { color: colors.foreground, writingDirection: inputDirection },
                  ]}
                >
                  {error}
                </Text>
              </View>
            ) : null}

            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: isSaving || !cityCode }}
              disabled={isSaving || !cityCode}
              onPress={save}
              style={[
                styles.saveButton,
                { backgroundColor: colors.foreground, opacity: isSaving || !cityCode ? 0.6 : 1 },
              ]}
              testID="checkout-address-save"
            >
              {isSaving ? (
                <ActivityIndicator color={colors.card} size="small" />
              ) : (
                <Text style={[styles.saveText, { color: colors.card }]}>
                  {text.save}
                </Text>
              )}
            </Pressable>
          </KeyboardAwareScrollViewCompat>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, justifyContent: 'flex-end' },
  panel: { height: '94%', borderTopLeftRadius: 26, borderTopRightRadius: 26, overflow: 'hidden' },
  header: {
    minHeight: 58,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { flex: 1, textAlign: 'center', fontFamily: 'Inter_700Bold', fontSize: 17 },
  closeButton: { width: 37, height: 37, borderWidth: StyleSheet.hairlineWidth, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  headerSpacer: { width: 37 },
  formContent: { paddingHorizontal: 20, paddingTop: 19, paddingBottom: 24, gap: 13 },
  field: { gap: 7 },
  fieldLabel: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  input: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 13, paddingHorizontal: 13, fontFamily: 'Inter_400Regular', fontSize: 14 },
  cityButton: { minHeight: 48, borderWidth: StyleSheet.hairlineWidth, borderRadius: 13, alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 13 },
  cityValue: { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 14 },
  cityList: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 13, maxHeight: 190, overflow: 'hidden' },
  cityOption: { minHeight: 39, justifyContent: 'center', paddingHorizontal: 13, borderBottomWidth: StyleSheet.hairlineWidth },
  cityOptionText: { fontFamily: 'Inter_400Regular', fontSize: 13 },
  defaultRow: { minHeight: 52, borderWidth: StyleSheet.hairlineWidth, borderRadius: 13, alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, marginTop: 2 },
  defaultLabel: { flex: 1, fontFamily: 'Inter_500Medium', fontSize: 12 },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 11, borderRadius: 12 },
  errorText: { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18 },
  saveButton: { minHeight: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: 7 },
  saveText: { fontFamily: 'Inter_700Bold', fontSize: 14 },
});
