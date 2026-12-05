import { useState } from 'react';
import { Text, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetDeliveryAddressesQueryKey,
  useCreateDeliveryAddress,
  useDeleteDeliveryAddress,
  useGetDeliveryAddresses,
  useUpdateDeliveryAddress,
  type CreateDeliveryAddressRequest,
  type DeliveryAddress,
} from '@workspace/api-client-react';
import { CheckoutAddressFormModal } from '@/components/CheckoutAddressFormModal';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import {
  Button, Card, ConfirmModal, EmptyState, ErrorState, LoadingState, Notice, SectionHeader, errorMessage, s, useDir, type Locale,
} from './shared';

export function AddressesView({ locale, enabled, onBack }: { locale: Locale; enabled: boolean; onBack: () => void }) {
  const c = useOnboardingColors();
  const d = useDir(locale);
  const qc = useQueryClient();
  const q = useGetDeliveryAddresses({ query: { enabled } });
  const create = useCreateDeliveryAddress();
  const update = useUpdateDeliveryAddress();
  const remove = useDeleteDeliveryAddress();
  const [editing, setEditing] = useState<DeliveryAddress | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<DeliveryAddress | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const refresh = () => qc.invalidateQueries({ queryKey: getGetDeliveryAddressesQueryKey() });
  const open = (a: DeliveryAddress | null) => { setEditing(a); setFormError(null); setFormOpen(true); };

  const save = async (value: CreateDeliveryAddressRequest | Partial<CreateDeliveryAddressRequest>) => {
    setFormError(null);
    try {
      if (editing) await update.mutateAsync({ addressId: editing.id, data: value });
      else await create.mutateAsync({ data: value as CreateDeliveryAddressRequest });
      await refresh();
      setFormOpen(false);
    } catch (e) {
      setFormError(errorMessage(e, d.t('تعذر حفظ العنوان.', 'Could not save the address.')));
    }
  };

  const makeDefault = async (a: DeliveryAddress) => {
    setActionError(null);
    try { await update.mutateAsync({ addressId: a.id, data: { isDefault: true } }); await refresh(); }
    catch (e) { setActionError(errorMessage(e, d.t('تعذر تعيين العنوان الافتراضي.', 'Could not set default address.'))); }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleteError(null);
    try { await remove.mutateAsync({ addressId: toDelete.id }); await refresh(); setToDelete(null); }
    catch (e) { setDeleteError(errorMessage(e, d.t('تعذر حذف العنوان.', 'Could not delete the address.'))); }
  };

  const list = q.data?.addresses ?? [];
  return (
    <View style={{ gap: 14 }}>
      <SectionHeader locale={locale} title={d.t('عناوين التوصيل', 'Delivery addresses')} onBack={onBack} />
      {actionError ? <Notice locale={locale} tone="error" text={actionError} /> : null}
      {q.isLoading ? <LoadingState /> : q.isError ? (
        <ErrorState locale={locale} message={errorMessage(q.error, d.t('تعذر تحميل العناوين.', 'Could not load addresses.'))} onRetry={() => q.refetch()} />
      ) : list.length === 0 ? (
        <EmptyState locale={locale} icon="map-marker-plus-outline" title={d.t('لا توجد عناوين محفوظة', 'No saved addresses')} body={d.t('أضف عنوانًا لتسريع إتمام طلباتك.', 'Add an address to speed up checkout.')}
          action={<Button label={d.t('إضافة عنوان', 'Add address')} onPress={() => open(null)} icon="plus" testID="addresses-add-empty" />} />
      ) : (
        <>
          {list.map((a) => (
            <Card key={a.id} style={{ padding: 16, gap: 8 }}>
              <View style={{ flexDirection: d.row, justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={[s.sectionTitle, { marginBottom: 0, color: c.foreground }]}>{a.recipientName}</Text>
                {a.isDefault ? <Text style={{ fontFamily: 'Cairo_600SemiBold', fontSize: 11, color: c.accentForeground, backgroundColor: c.accent, paddingHorizontal: 9, borderRadius: 999 }}>{d.t('افتراضي', 'Default')}</Text> : null}
              </View>
              <Text style={[s.body, { color: c.mutedForeground, textAlign: d.textAlign }]}>
                {[d.isArabic ? a.cityAr : a.cityEn, a.area, a.street, a.buildingApartment].filter(Boolean).join(d.isArabic ? '، ' : ', ')}
              </Text>
              <Text style={[s.body, { color: c.foreground, textAlign: d.textAlign, writingDirection: 'ltr' }]}>{a.phone}</Text>
              <View style={{ flexDirection: d.row, gap: 8, flexWrap: 'wrap' }}>
                <Button label={d.t('تعديل', 'Edit')} onPress={() => open(a)} variant="outline" icon="pencil-outline" testID={`address-edit-${a.id}`} />
                {!a.isDefault ? <Button label={d.t('اجعله افتراضيًا', 'Make default')} onPress={() => makeDefault(a)} variant="outline" disabled={update.isPending} testID={`address-default-${a.id}`} /> : null}
                <Button label={d.t('حذف', 'Delete')} onPress={() => { setDeleteError(null); setToDelete(a); }} variant="outline" icon="trash-can-outline" testID={`address-delete-${a.id}`} />
              </View>
            </Card>
          ))}
          <Button label={d.t('إضافة عنوان جديد', 'Add new address')} onPress={() => open(null)} icon="plus" testID="addresses-add" />
        </>
      )}
      <CheckoutAddressFormModal visible={formOpen} locale={locale} address={editing} isSaving={create.isPending || update.isPending} error={formError} onClose={() => setFormOpen(false)} onSave={save} saveLabel={d.t('حفظ العنوان', 'Save address')} />
      <ConfirmModal visible={Boolean(toDelete)} locale={locale} testID="address-delete-dialog"
        title={d.t('حذف العنوان؟', 'Delete address?')}
        body={d.t('سيتم حذف هذا العنوان من حسابك. لن تتأثر الطلبات السابقة.', 'This address will be removed from your account. Past orders are not affected.')}
        confirmLabel={d.t('حذف', 'Delete')} busy={remove.isPending} error={deleteError} onConfirm={confirmDelete} onCancel={() => setToDelete(null)} />
    </View>
  );
}
