import { useAppPreferences } from '@/providers/AppPreferencesProvider';
import { useCallback } from 'react';
import { Alert } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { CartScreenView } from '@/components/CartScreenView';
import { useCart } from '@/providers/CartProvider';
import { cartActionMessage } from '@/lib/cart-errors';

export default function CartScreen() {
  const { lang } = useLocalSearchParams<{ lang?: string }>();
  const { locale } = useAppPreferences();
  const isArabic = locale === 'ar';
  const cart = useCart();
  const cartError =
    cart.error === 'CART_LOAD_FAILED'
      ? isArabic
        ? 'تعذر الاتصال بالخادم.'
        : 'Could not reach the cart service.'
      : null;
  const cartNotice = cart.notice
    ? isArabic
      ? {
          GUEST_CART_RESTORE_FAILED: 'تعذر استعادة سلة الضيف المحفوظة على هذا الجهاز.',
          GUEST_CART_REFRESH_FAILED: 'تعذر تحديث السعر والتوفر؛ بقيت عناصر السلة محفوظة على الجهاز.',
          GUEST_CART_MERGE_FAILED: 'تعذر دمج السلة مع الحساب؛ بقيت العناصر محفوظة على الجهاز. سجّل الدخول وحاول مجددًا.',
        }[cart.notice] ?? 'تعذر تحديث سلة الضيف. بقيت العناصر المحفوظة على الجهاز دون تغيير.'
      : {
          GUEST_CART_RESTORE_FAILED: 'The saved guest cart could not be restored on this device.',
          GUEST_CART_REFRESH_FAILED: 'Prices and availability could not be refreshed; cart items remain saved on this device.',
          GUEST_CART_MERGE_FAILED: 'The guest cart could not be merged into your account. Items remain saved on this device; sign in and retry.',
        }[cart.notice] ?? 'The guest cart could not be updated. Saved items remain unchanged on this device.'
    : null;

  const changeQuantity = useCallback(
    async (productId: string, quantity: number) => {
      try {
        await cart.setQuantity(productId, quantity);
      } catch (error) {
        const code = (error as { code?: string }).code;
        if (code === 'PRICE_CHANGED') {
          Alert.alert(
            isArabic ? 'تغيّر السعر' : 'Price changed',
            isArabic
              ? 'هل توافق على السعر الحالي وتحديث كمية المنتج؟'
              : 'Accept the current price and update the quantity?',
            [
              {
                text: isArabic ? 'إلغاء' : 'Cancel',
                style: 'cancel',
              },
              {
                text: isArabic ? 'تأكيد السعر' : 'Accept price',
                onPress: () => {
                  void cart.setQuantity(productId, quantity, true).catch((error) => {
                    Alert.alert(
                      isArabic ? 'تعذر تحديث السلة' : 'Cart update failed',
                      cartActionMessage(error, locale),
                    );
                  });
                },
              },
            ],
          );
          return;
        }
        Alert.alert(
          isArabic ? 'تعذر تحديث السلة' : 'Cart update failed',
          cartActionMessage(error, locale),
        );
      }
    },
    [cart, isArabic, locale],
  );

  const removeProduct = useCallback(
    async (productId: string) => {
      try {
        await cart.removeProduct(productId);
      } catch (error) {
        Alert.alert(
          isArabic ? 'تعذر إزالة المنتج' : 'Could not remove item',
          cartActionMessage(error, locale),
        );
      }
    },
    [cart, isArabic, locale],
  );

  return (
    <CartScreenView
      cart={cart.cart}
      error={cartError}
      isLoading={cart.isLoading}
      locale={locale}
      notice={cartNotice}
      onDecrease={(productId) => {
        const item = cart.items.find((entry) => entry.productId === productId);
        if (item) void changeQuantity(productId, item.quantity - 1);
      }}
      onIncrease={(productId) => {
        const item = cart.items.find((entry) => entry.productId === productId);
        if (item) void changeQuantity(productId, item.quantity + 1);
      }}
      onNavigate={(tab) => {
        if (tab === 'home') {
          router.push({ pathname: '/home', params: { lang: locale } });
        } else if (tab === 'categories') {
          router.push({ pathname: '/categories', params: { lang: locale } });
        } else if (tab === 'account') {
          router.push({ pathname: '/login', params: { lang: locale } });
        }
      }}
      onCheckout={() => {
        router.push({ pathname: '/delivery-address', params: { lang: locale } });
      }}
      onRemove={(productId) => void removeProduct(productId)}
      onRetry={() => void cart.refresh()}
    />
  );
}
