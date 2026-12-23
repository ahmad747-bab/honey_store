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
import * as Location from 'expo-location';
import type {
  CreateDeliveryAddressRequest,
  DeliveryAddress,
  UpdateDeliveryAddressRequest,
} from '@workspace/api-client-react';
import { SYRIAN_CITIES, useGetAccount } from '@workspace/api-client-react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { useAuth } from '@/providers/AuthProvider';

type AddressFormValue = CreateDeliveryAddressRequest | UpdateDeliveryAddressRequest;

type Props = {
  visible: boolean;
  inline?: boolean;
  saveLabel?: string;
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
    fromAccount: 'معبّى من حسابك. غيّره إذا الطلب لشخص تاني.',
    city: 'المدينة',
    chooseCity: 'اختر المدينة',
    label: 'نوع العنوان',
    home: 'المنزل',
    work: 'العمل',
    other: 'أخرى',
    area: 'المنطقة',
    street: 'الشارع أو العنوان',
    building: 'رقم البناء والشقة (اختياري)',
    instructions: 'تعليمات إضافية للتوصيل (اختياري)',
    deliveryLocation: 'إحداثيات موقع التوصيل',
    deliveryLocationHelp: 'تُستخدم لحساب المسافة المباشرة ورسوم التوصيل، وليست مسافة الطريق.',
    latitude: 'خط العرض',
    longitude: 'خط الطول',
    useCurrentLocation: 'استخدام موقعي الحالي',
    locating: 'جارٍ تحديد الموقع',
    locationPermission: 'اسمح للتطبيق بالوصول إلى الموقع أو أدخل الإحداثيات يدويًا.',
    invalidCoordinates: 'أدخل خط العرض وخط الطول معًا بصيغة صحيحة.',
    default: 'تعيين كعنوان افتراضي',
    save: 'حفظ العنوان والمتابعة',
    saving: 'جارٍ الحفظ',
    cancel: 'إلغاء',
    invalidName: 'أدخل اسمًا كاملًا لا يقل عن حرفين.',
    invalidPhone: 'أدخل رقم جوال سوريًا بصيغة 09XXXXXXXX أو +9639XXXXXXXX.',
    requiredAddress: 'أكمل المدينة والمنطقة والشارع.',
  },
  en: {
    add: 'Add delivery address',
    edit: 'Edit delivery address',
    close: 'Close',
    recipient: 'Recipient name',
    phone: 'Phone number',
    fromAccount: 'Filled in from your account. Change it if the order is for someone else.',
    city: 'City',
    chooseCity: 'Choose a city',
    label: 'Address type',
    home: 'Home',
    work: 'Work',
    other: 'Other',
    area: 'Area',
    street: 'Street or address',
    building: 'Building and apartment (optional)',
    instructions: 'Additional delivery instructions (optional)',
    deliveryLocation: 'Delivery location coordinates',
    deliveryLocationHelp: 'Used to calculate direct-line distance and delivery fees, not driving distance.',
    latitude: 'Latitude',
    longitude: 'Longitude',
    useCurrentLocation: 'Use my current location',
    locating: 'Getting location',
    locationPermission: 'Allow location access or enter coordinates manually.',
    invalidCoordinates: 'Enter valid latitude and longitude together.',
    default: 'Set as default address',
    save: 'Save address and continue',
    saving: 'Saving',
    cancel: 'Cancel',
    invalidName: 'Enter a full name with at least two characters.',
    invalidPhone: 'Enter a Syrian mobile as 09XXXXXXXX or +9639XXXXXXXX.',
    requiredAddress: 'Choose a city and enter an area and street.',
  },
} as const;

function normalizeSyrianPhone(value: string): string | null {
  let normalized = value.replace(/[\s()-]/g, '');
  if (/^09\d{8}$/.test(normalized)) normalized = `+963${normalized.slice(1)}`;
  else if (/^9639\d{8}$/.test(normalized)) normalized = `+${normalized}`;
  else if (/^009639\d{8}$/.test(normalized)) normalized = `+${normalized.slice(2)}`;
  return /^\+9639\d{8}$/.test(normalized) ? normalized : null;
}

/** "+963912345678" as people write it: "0912345678". */
const localPhone = (phone: string) => phone.replace(/^\+963/, '0');

export function CheckoutAddressFormModal({
  visible,
  inline = false,
  locale,
  address = null,
  isSaving,
  error = null,
  onClose,
  onSave,
  saveLabel,
}: Props) {
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const isArabic = locale === 'ar';
  const text = labels[locale];
  const { accessToken } = useAuth();
  const owner = useGetAccount({ query: { enabled: visible && Boolean(accessToken), retry: false } }).data?.user;
  const ownerName = owner?.fullName ?? '';
  const ownerPhone = localPhone(owner?.phone ?? '');
  const [recipientName, setRecipientName] = useState('');
  const [phone, setPhone] = useState('');
  const [addressLabel, setAddressLabel] = useState<string | null>(null);
  const [cityCode, setCityCode] = useState<DeliveryAddress['cityCode'] | null>(null);
  const [area, setArea] = useState('');
  const [street, setStreet] = useState('');
  const [buildingApartment, setBuildingApartment] = useState('');
  const [instructions, setInstructions] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [showCities, setShowCities] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setRecipientName(address?.recipientName ?? '');
    setPhone(localPhone(address?.phone ?? ''));
    setAddressLabel(address?.addressLabel ?? null);
    setCityCode(address?.cityCode ?? null);
    setArea(address?.area ?? '');
    setStreet(address?.street ?? '');
    setBuildingApartment(address?.buildingApartment ?? '');
    setInstructions(address?.instructions ?? address?.details ?? '');
    setLatitude(address?.latitude == null ? '' : String(address.latitude));
    setLongitude(address?.longitude == null ? '' : String(address.longitude));
    setIsDefault(address?.isDefault ?? false);
    setShowCities(false);
    setLocalError(null);
  }, [address, visible]);

  // A new address starts with the account's own name and number; what was typed meanwhile stays.
  useEffect(() => {
    if (!visible || address) return;
    setRecipientName((current) => current || ownerName);
    setPhone((current) => current || ownerPhone);
  }, [address, ownerName, ownerPhone, visible]);

  const selectedCity = SYRIAN_CITIES.find((city) => city.code === cityCode);
  const direction = isArabic ? 'row-reverse' : 'row';
  const inputDirection = isArabic ? 'rtl' : 'ltr';

  const save = () => {
    if (recipientName.trim().length < 2) {
      setLocalError(text.invalidName);
      return;
    }
    const normalizedPhone = normalizeSyrianPhone(phone);
    if (!normalizedPhone) {
      setLocalError(text.invalidPhone);
      return;
    }
    if (!cityCode || area.trim().length < 2 || street.trim().length < 2) {
      setLocalError(text.requiredAddress);
      return;
    }
    const hasLatitude = latitude.trim().length > 0;
    const hasLongitude = longitude.trim().length > 0;
    const parsedLatitude = hasLatitude ? Number(latitude.replace(',', '.')) : null;
    const parsedLongitude = hasLongitude ? Number(longitude.replace(',', '.')) : null;
    if (
      hasLatitude !== hasLongitude ||
      (hasLatitude &&
        hasLongitude &&
        (!Number.isFinite(parsedLatitude) ||
          !Number.isFinite(parsedLongitude) ||
          parsedLatitude! < -90 ||
          parsedLatitude! > 90 ||
          parsedLongitude! < -180 ||
          parsedLongitude! > 180))
    ) {
      setLocalError(text.invalidCoordinates);
      return;
    }
    onSave({
      addressLabel,
      recipientName: recipientName.trim(),
      phone: normalizedPhone,
      cityCode,
      area: area.trim(),
      street: street.trim(),
      buildingApartment: buildingApartment.trim() || null,
      instructions: instructions.trim() || null,
      details: null,
      latitude: parsedLatitude,
      longitude: parsedLongitude,
      isDefault,
    });
  };

  const useCurrentLocation = async () => {
    setIsLocating(true);
    setLocalError(null);
    try {
      let permission = await Location.getForegroundPermissionsAsync();
      if (!permission.granted) {
        permission = await Location.requestForegroundPermissionsAsync();
      }
      if (!permission.granted) {
        setLocalError(text.locationPermission);
        return;
      }
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setLatitude(position.coords.latitude.toFixed(6));
      setLongitude(position.coords.longitude.toFixed(6));
    } catch {
      setLocalError(text.locationPermission);
    } finally {
      setIsLocating(false);
    }
  };

  const field = (
    title: string,
    value: string,
    onChangeText: (next: string) => void,
    accessibilityLabel: string,
    options: {
      phone?: boolean;
      multiline?: boolean;
      testID?: string;
      keyboardType?: 'default' | 'decimal-pad' | 'phone-pad';
    } = {},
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
        autoCapitalize={options.phone || options.keyboardType === 'decimal-pad' ? 'none' : 'words'}
        keyboardType={options.keyboardType ?? (options.phone ? 'phone-pad' : 'default')}
        multiline={options.multiline}
        onChangeText={(next) => {
          setLocalError(null);
          onChangeText(next);
        }}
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
        testID={options.testID}
        value={value}
      />
    </View>
  );

  const formError = localError ?? error;
  const formFields = (
    <>
      <View style={styles.field}>
        <Text style={[styles.fieldLabel, { color: colors.foreground, writingDirection: inputDirection }]}>
          {text.label}
        </Text>
        <View style={[styles.labelOptions, { flexDirection: direction }]}>
          {(['home', 'work', 'other'] as const).map((label) => {
            const selected = addressLabel === label;
            const labelText = text[label];
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected }}
                key={label}
                onPress={() => {
                  setAddressLabel(selected ? null : label);
                  setLocalError(null);
                }}
                style={[
                  styles.labelOption,
                  {
                    backgroundColor: selected ? colors.secondary : colors.card,
                    borderColor: selected ? colors.primary : colors.border,
                  },
                ]}
                testID={`delivery-address-label-${label}`}
              >
                <Text style={[styles.labelOptionText, { color: colors.foreground }]}>
                  {labelText}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      {field(text.recipient, recipientName, setRecipientName, text.recipient, {
        testID: 'delivery-address-recipient',
      })}
      {field(text.phone, phone, setPhone, text.phone, {
        phone: true,
        testID: 'delivery-address-phone',
      })}
      {!address && ownerName !== '' && recipientName === ownerName && phone === ownerPhone ? (
        <Text
          style={[
            styles.ownerHint,
            { color: colors.mutedForeground, textAlign: isArabic ? 'right' : 'left', writingDirection: inputDirection },
          ]}
        >
          {text.fromAccount}
        </Text>
      ) : null}
      <View style={styles.field}>
        <Text style={[styles.fieldLabel, { color: colors.foreground, writingDirection: inputDirection }]}>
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
          testID="delivery-address-city"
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
                  setLocalError(null);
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
      {field(text.area, area, setArea, text.area, { testID: 'delivery-address-area' })}
      {field(text.street, street, setStreet, text.street, { testID: 'delivery-address-street' })}
      {field(text.building, buildingApartment, setBuildingApartment, text.building, {
        testID: 'delivery-address-building',
      })}
      {field(text.instructions, instructions, setInstructions, text.instructions, {
        multiline: true,
        testID: 'delivery-address-instructions',
      })}
      <View style={[styles.locationCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.fieldLabel, { color: colors.foreground, writingDirection: inputDirection }]}>
          {text.deliveryLocation}
        </Text>
        <Text style={[styles.locationHelp, { color: colors.mutedForeground, writingDirection: inputDirection }]}>
          {text.deliveryLocationHelp}
        </Text>
        <View style={[styles.coordinateRow, { flexDirection: direction }]}>
          <View style={styles.coordinateField}>
            {field(text.latitude, latitude, setLatitude, text.latitude, {
              keyboardType: 'decimal-pad',
              testID: 'delivery-address-latitude',
            })}
          </View>
          <View style={styles.coordinateField}>
            {field(text.longitude, longitude, setLongitude, text.longitude, {
              keyboardType: 'decimal-pad',
              testID: 'delivery-address-longitude',
            })}
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: isLocating }}
          disabled={isLocating}
          onPress={useCurrentLocation}
          style={[styles.locationButton, { borderColor: colors.border, flexDirection: direction }]}
          testID="delivery-address-use-current-location"
        >
          {isLocating ? (
            <ActivityIndicator color={colors.primary} size="small" />
          ) : (
            <MaterialCommunityIcons name="crosshairs-gps" size={17} color={colors.primary} />
          )}
          <Text style={[styles.locationButtonText, { color: colors.foreground }]}>
            {isLocating ? text.locating : text.useCurrentLocation}
          </Text>
        </Pressable>
      </View>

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

      {formError ? (
        <View style={[styles.errorBox, { backgroundColor: colors.secondary }]}>
          <MaterialCommunityIcons name="alert-circle-outline" size={17} color={colors.primary} />
          <Text
            style={[
              styles.errorText,
              { color: colors.foreground, writingDirection: inputDirection },
            ]}
          >
            {formError}
          </Text>
        </View>
      ) : null}
    </>
  );
  const saveButton = (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isSaving }}
      disabled={isSaving}
      onPress={save}
      style={[
        styles.saveButton,
        { backgroundColor: colors.foreground, opacity: isSaving ? 0.6 : 1 },
      ]}
      testID="checkout-address-save"
    >
      {isSaving ? (
        <ActivityIndicator color={colors.card} size="small" />
      ) : (
        <Text style={[styles.saveText, { color: colors.card }]}>{saveLabel ?? text.save}</Text>
      )}
    </Pressable>
  );

  if (inline) {
    return (
      <View style={[styles.inlineCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text
          accessibilityRole="header"
          style={[
            styles.inlineTitle,
            { color: colors.foreground, writingDirection: inputDirection },
          ]}
        >
          {address ? text.edit : text.add}
        </Text>
        <View style={styles.inlineFormContent}>
          {formFields}
          {saveButton}
        </View>
      </View>
    );
  }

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
            {formFields}
            {saveButton}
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
  title: { flex: 1, textAlign: 'center', fontFamily: 'ElMessiri_700Bold', fontSize: 17 },
  closeButton: { width: 37, height: 37, borderWidth: StyleSheet.hairlineWidth, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  headerSpacer: { width: 37 },
  formContent: { paddingHorizontal: 20, paddingTop: 19, paddingBottom: 24, gap: 13 },
  inlineCard: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 20, paddingBottom: 16 },
  inlineTitle: { paddingHorizontal: 18, paddingTop: 17, fontFamily: 'Cairo_700Bold', fontSize: 15, textAlign: 'right' },
  inlineFormContent: { paddingHorizontal: 15, paddingTop: 12, gap: 11 },
  field: { gap: 7 },
  locationCard: { gap: 9, borderWidth: StyleSheet.hairlineWidth, borderRadius: 14, padding: 12 },
  locationHelp: { fontFamily: 'Cairo_400Regular', fontSize: 11, lineHeight: 17 },
  coordinateRow: { gap: 9 },
  coordinateField: { flex: 1 },
  locationButton: { minHeight: 40, borderWidth: StyleSheet.hairlineWidth, borderRadius: 11, alignItems: 'center', justifyContent: 'center', gap: 7 },
  locationButtonText: { fontFamily: 'Cairo_600SemiBold', fontSize: 12 },
  labelOptions: { gap: 8 },
  labelOption: { minHeight: 38, flex: 1, borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  labelOptionText: { fontFamily: 'Cairo_500Medium', fontSize: 12 },
  ownerHint: { fontFamily: 'Cairo_400Regular', fontSize: 11, lineHeight: 18, marginTop: -6 },
  fieldLabel: { fontFamily: 'Cairo_600SemiBold', fontSize: 12 },
  input: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 13, paddingHorizontal: 13, fontFamily: 'Cairo_400Regular', fontSize: 14 },
  cityButton: { minHeight: 48, borderWidth: StyleSheet.hairlineWidth, borderRadius: 13, alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 13 },
  cityValue: { flex: 1, fontFamily: 'Cairo_400Regular', fontSize: 14 },
  cityList: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 13, maxHeight: 190, overflow: 'hidden' },
  cityOption: { minHeight: 39, justifyContent: 'center', paddingHorizontal: 13, borderBottomWidth: StyleSheet.hairlineWidth },
  cityOptionText: { fontFamily: 'Cairo_400Regular', fontSize: 13 },
  defaultRow: { minHeight: 52, borderWidth: StyleSheet.hairlineWidth, borderRadius: 13, alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, marginTop: 2 },
  defaultLabel: { flex: 1, fontFamily: 'Cairo_500Medium', fontSize: 12 },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 11, borderRadius: 12 },
  errorText: { flex: 1, fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 18 },
  saveButton: { minHeight: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: 7 },
  saveText: { fontFamily: 'Cairo_700Bold', fontSize: 14 },
});
