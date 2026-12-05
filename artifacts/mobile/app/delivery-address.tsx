import { useCallback, useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';
import {
  getGetCheckoutSummaryQueryKey,
  getGetDeliveryAddressesQueryKey,
  useCreateDeliveryAddress,
  useDeleteDeliveryAddress,
  useGetDeliveryAddresses,
  useUpdateDeliveryAddress,
} from '@workspace/api-client-react';
import type {
  CreateDeliveryAddressRequest,
  DeliveryAddress,
  UpdateDeliveryAddressRequest,
} from '@workspace/api-client-react';
import { DeliveryAddressScreenView } from '@/components/DeliveryAddressScreenView';
import { useAuth } from '@/providers/AuthProvider';

type AddressFormValue = CreateDeliveryAddressRequest | UpdateDeliveryAddressRequest;

function apiErrorMessage(error: unknown, locale: 'ar' | 'en') {
  const data =
    error && typeof error === 'object' && 'data' in error
      ? error.data
      : null;
  const code =
    data && typeof data === 'object' && 'code' in data
      ? String(data.code)
      : '';
  const translated: Record<'ar' | 'en', Record<string, string>> = {
    ar: {
      INVALID_ADDRESS_PHONE: 'أدخل رقم جوال سوريًا صحيحًا.',
      INVALID_ADDRESS_CITY: 'اختر مدينة سورية مدعومة.',
      INVALID_ADDRESS: 'تحقق من بيانات العنوان المطلوبة.',
    },
    en: {
      INVALID_ADDRESS_PHONE: 'Enter a valid Syrian mobile number.',
      INVALID_ADDRESS_CITY: 'Choose a supported Syrian city.',
      INVALID_ADDRESS: 'Check the required address fields.',
    },
  };
  if (translated[locale][code]) return translated[locale][code];
  if (data && typeof data === 'object' && 'message' in data) {
    const message = data.message;
    if (typeof message === 'string' && message.trim()) return message;
  }
  return locale === 'ar'
    ? 'تعذر إكمال العملية. تحقق من الاتصال وحاول مرة أخرى.'
    : 'The request failed. Check your connection and try again.';
}

export default function DeliveryAddressScreen() {
  const params = useLocalSearchParams<{ lang?: string }>();
  const { locale } = useAppPreferences();
  const isArabic = locale === 'ar';
  const { accessToken, isSessionReady } = useAuth();
  const authenticated = isSessionReady && Boolean(accessToken);
  const queryClient = useQueryClient();
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [editingAddress, setEditingAddress] = useState<DeliveryAddress | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const addressesQuery = useGetDeliveryAddresses({
    query: {
      enabled: authenticated,
      retry: false,
      staleTime: 0,
    },
  });
  const createAddressMutation = useCreateDeliveryAddress();
  const updateAddressMutation = useUpdateDeliveryAddress();
  const deleteAddressMutation = useDeleteDeliveryAddress();
  const addresses = addressesQuery.data?.addresses ?? [];

  useEffect(() => {
    setSelectedAddressId((current) => {
      if (current && addresses.some((address) => address.id === current)) {
        return current;
      }
      return (
        addresses.find((address) => address.isDefault)?.id ??
        addresses[0]?.id ??
        null
      );
    });
  }, [addresses]);

  const invalidateAddresses = useCallback(
    () =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: getGetDeliveryAddressesQueryKey(),
        }),
        queryClient.invalidateQueries({
          queryKey: getGetCheckoutSummaryQueryKey(),
        }),
      ]),
    [queryClient],
  );

  const continueToDeliveryMethod = useCallback(
    (addressId: string) => {
      router.navigate({
        pathname: '/delivery-method',
        params: { lang: locale, addressId },
      });
    },
    [locale],
  );

  const saveAddress = useCallback(
    async (value: AddressFormValue) => {
      setFormError(null);
      try {
        const savedAddress = editingAddress
          ? await updateAddressMutation.mutateAsync({
              addressId: editingAddress.id,
              data: value as UpdateDeliveryAddressRequest,
            })
          : await createAddressMutation.mutateAsync({
              data: value as CreateDeliveryAddressRequest,
            });
        setSelectedAddressId(savedAddress.id);
        setEditingAddress(null);
        await invalidateAddresses();
        continueToDeliveryMethod(savedAddress.id);
      } catch (error) {
        setFormError(apiErrorMessage(error, locale));
      }
    },
    [
      continueToDeliveryMethod,
      createAddressMutation,
      editingAddress,
      invalidateAddresses,
      locale,
      updateAddressMutation,
    ],
  );

  const deleteAddress = useCallback(
    (address: DeliveryAddress) => {
      Alert.alert(
        isArabic ? 'حذف العنوان' : 'Delete address',
        isArabic ? 'هل تريد حذف عنوان التوصيل هذا؟' : 'Delete this delivery address?',
        [
          { text: isArabic ? 'إلغاء' : 'Cancel', style: 'cancel' },
          {
            text: isArabic ? 'حذف' : 'Delete',
            style: 'destructive',
            onPress: () => {
              void deleteAddressMutation
                .mutateAsync({ addressId: address.id })
                .then(async () => {
                  if (selectedAddressId === address.id) setSelectedAddressId(null);
                  if (editingAddress?.id === address.id) setEditingAddress(null);
                  await invalidateAddresses();
                })
                .catch((error) =>
                  Alert.alert(
                    isArabic ? 'تعذر حذف العنوان' : 'Address could not be deleted',
                    apiErrorMessage(error, locale),
                  ),
                );
            },
          },
        ],
      );
    },
    [
      deleteAddressMutation,
      editingAddress,
      invalidateAddresses,
      isArabic,
      locale,
      selectedAddressId,
    ],
  );

  const onBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace({ pathname: '/checkout', params: { lang: locale } });
  }, [locale]);

  const onSignIn = useCallback(() => {
    router.push({
      pathname: '/login',
      params: { lang: locale, returnTo: 'delivery-address' },
    });
  }, [locale]);

  const queryError = addressesQuery.isError
    ? apiErrorMessage(addressesQuery.error, locale)
    : null;

  return (
    <DeliveryAddressScreenView
      addresses={addresses}
      authenticated={authenticated}
      editingAddress={editingAddress}
      error={queryError}
      formError={formError}
      isLoading={!isSessionReady || (authenticated && addressesQuery.isLoading)}
      isSaving={createAddressMutation.isPending || updateAddressMutation.isPending}
      locale={locale}
      onBack={onBack}
      onCancelEdit={() => {
        setEditingAddress(null);
        setFormError(null);
      }}
      onContinue={() => {
        if (selectedAddressId) continueToDeliveryMethod(selectedAddressId);
      }}
      onDeleteAddress={deleteAddress}
      onEditAddress={(address) => {
        setEditingAddress(address);
        setFormError(null);
      }}
      onRetry={() => void addressesQuery.refetch()}
      onSaveAddress={(value) => void saveAddress(value)}
      onSelectAddress={setSelectedAddressId}
      onSignIn={onSignIn}
      selectedAddressId={selectedAddressId}
    />
  );
}
