import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { DeliveryAddress, DeliveryMethod } from '@workspace/api-client-react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CheckoutSection, type IconName } from '@/components/checkout/CheckoutKit';
import { HorizontalRow } from '@/components/HorizontalRow';
import { PressableScale } from '@/components/motion/PressableScale';
import { usePerkText } from '@/components/PerkScreen';
import { useColors } from '@/hooks/useColors';

function labelIcon(label: string | null | undefined): IconName {
  if (/عمل|مكتب|work|office/i.test(label ?? '')) return 'briefcase-outline';
  if (/منزل|بيت|home/i.test(label ?? '')) return 'home-variant-outline';
  return 'map-marker-outline';
}

/** Where the order goes: the chosen address, a tap to switch, and a way to add one. */
export function AddressSection({
  addresses,
  selected,
  delivery,
  canChangeDelivery,
  onSelect,
  onAdd,
  onEdit,
  onChangeDelivery,
}: {
  addresses: DeliveryAddress[];
  selected: DeliveryAddress | null;
  delivery: DeliveryMethod | null;
  canChangeDelivery: boolean;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onEdit: (address: DeliveryAddress) => void;
  onChangeDelivery: () => void;
}) {
  const colors = useColors();
  const { t, row, align, writing, isArabic } = usePerkText();
  const line = { textAlign: align, writingDirection: writing } as const;
  const city = (address: DeliveryAddress) => (isArabic ? address.cityAr : address.cityEn);

  return (
    <CheckoutSection
      action={selected ? { label: t('عنوان جديد', 'New address'), icon: 'plus', onPress: onAdd, testID: 'checkout-add-address' } : undefined}
      icon="map-marker"
      testID="checkout-address"
      title={t('وين منوصّل طلبك؟', 'Where should we deliver?')}
    >
      {selected ? (
        <View style={[styles.address, { backgroundColor: colors.background, borderColor: colors.primary, flexDirection: row }]} testID="checkout-selected-address">
          <View style={[styles.addressIcon, { backgroundColor: colors.secondary }]}>
            <MaterialCommunityIcons color={colors.link} name={labelIcon(selected.addressLabel)} size={22} />
          </View>
          <View style={styles.flex}>
            <Text style={[styles.addressTitle, line, { color: colors.foreground }]}>
              {[selected.addressLabel, city(selected)].filter(Boolean).join(' · ')}
            </Text>
            <Text style={[styles.addressLine, line, { color: colors.foreground }]}>
              {[selected.area, selected.street, selected.buildingApartment].filter(Boolean).join(isArabic ? '، ' : ', ')}
            </Text>
            <Text style={[styles.addressLine, line, { color: colors.mutedForeground }]}>
              {`${selected.recipientName} · ${selected.phone.replace(/^\+963/, '0')}`}
            </Text>
            {selected.instructions ? (
              <Text numberOfLines={2} style={[styles.addressLine, line, { color: colors.mutedForeground }]}>{selected.instructions}</Text>
            ) : null}
            {selected.latitude != null ? (
              <View style={[styles.pin, { flexDirection: row }]}>
                <MaterialCommunityIcons color={colors.link} name="map-marker-check" size={15} />
                <Text style={[styles.pinText, { color: colors.link }]}>{t('موقعك محدّد للمندوب', 'Your location is set for the courier')}</Text>
              </View>
            ) : null}
          </View>
          <Pressable
            accessibilityLabel={t('تعديل العنوان', 'Edit the address')}
            accessibilityRole="button"
            hitSlop={6}
            onPress={() => onEdit(selected)}
            style={[styles.edit, { backgroundColor: colors.card, borderColor: colors.border }]}
            testID="checkout-edit-address"
          >
            <MaterialCommunityIcons color={colors.foreground} name="pencil-outline" size={18} />
          </Pressable>
        </View>
      ) : (
        <PressableScale
          accessibilityRole="button"
          onPress={onAdd}
          style={[styles.empty, { borderColor: colors.primary, backgroundColor: colors.background }]}
          testID="checkout-add-first-address"
        >
          <MaterialCommunityIcons color={colors.primary} name="map-marker-plus-outline" size={30} />
          <Text style={[styles.addressTitle, { color: colors.foreground }]}>{t('ضيف عنوانك', 'Add your address')}</Text>
          <Text style={[styles.addressLine, { color: colors.mutedForeground }]}>{t('مرة وحدة، ومنتذكّره للطلبات الجاية', 'Once only; we remember it for next time')}</Text>
        </PressableScale>
      )}

      {addresses.length > 1 ? (
        <HorizontalRow contentContainerStyle={styles.chips} rtl={isArabic} testID="checkout-address-choices">
          {addresses.map((address) => {
            const active = address.id === selected?.id;
            return (
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                key={address.id}
                onPress={() => onSelect(address.id)}
                style={[styles.chip, { flexDirection: row, borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.secondary : colors.card }]}
                testID={`checkout-address-${address.id}`}
              >
                <MaterialCommunityIcons color={active ? colors.link : colors.mutedForeground} name={active ? 'check-circle' : labelIcon(address.addressLabel)} size={17} />
                <Text numberOfLines={1} style={[styles.chipText, { color: colors.foreground }]}>
                  {`${address.addressLabel || city(address)} · ${address.area}`}
                </Text>
              </Pressable>
            );
          })}
        </HorizontalRow>
      ) : null}

      {delivery ? (
        <View style={[styles.delivery, { flexDirection: row, borderTopColor: colors.border }]}>
          <MaterialCommunityIcons color={colors.primary} name="truck-fast-outline" size={21} />
          <View style={styles.flex}>
            <Text style={[styles.deliveryName, line, { color: colors.foreground }]}>{isArabic ? delivery.nameAr : delivery.nameEn}</Text>
            {(isArabic ? delivery.descriptionAr : delivery.descriptionEn) ? (
              <Text style={[styles.deliveryNote, line, { color: colors.mutedForeground }]}>{isArabic ? delivery.descriptionAr : delivery.descriptionEn}</Text>
            ) : null}
          </View>
          {canChangeDelivery ? (
            <Pressable accessibilityRole="button" hitSlop={8} onPress={onChangeDelivery} testID="checkout-edit-delivery">
              <Text style={[styles.chipText, { color: colors.link }]}>{t('تغيير', 'Change')}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : canChangeDelivery ? (
        <Pressable accessibilityRole="button" onPress={onChangeDelivery} style={[styles.delivery, { flexDirection: row, borderTopColor: colors.border }]} testID="checkout-edit-delivery">
          <MaterialCommunityIcons color={colors.primary} name="truck-fast-outline" size={21} />
          <Text style={[styles.deliveryName, line, styles.flex, { color: colors.link }]}>{t('اختر طريقة التوصيل', 'Choose a delivery method')}</Text>
        </Pressable>
      ) : null}
    </CheckoutSection>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  address: { alignItems: 'flex-start', gap: 11, borderRadius: 18, borderWidth: 1.4, padding: 12 },
  addressIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  addressTitle: { fontFamily: 'Cairo_700Bold', fontSize: 15, lineHeight: 25 },
  addressLine: { fontFamily: 'Cairo_400Regular', fontSize: 13, lineHeight: 22 },
  pin: { alignItems: 'center', gap: 4, marginTop: 3 },
  pinText: { fontFamily: 'Cairo_600SemiBold', fontSize: 12, lineHeight: 19 },
  edit: { width: 38, height: 38, borderRadius: 19, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  empty: { minHeight: 122, borderRadius: 18, borderWidth: 1.4, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', gap: 3, padding: 14 },
  chips: { gap: 8 },
  chip: { minHeight: 42, maxWidth: 230, alignItems: 'center', gap: 6, borderRadius: 21, borderWidth: 1.2, paddingHorizontal: 13 },
  chipText: { flexShrink: 1, fontFamily: 'Cairo_600SemiBold', fontSize: 12.5, lineHeight: 20 },
  delivery: { alignItems: 'center', gap: 10, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12 },
  deliveryName: { fontFamily: 'Cairo_600SemiBold', fontSize: 13, lineHeight: 21 },
  deliveryNote: { fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 19 },
});
