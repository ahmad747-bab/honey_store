import { useAppPreferences } from '@/providers/AppPreferencesProvider';
import { useCallback } from 'react';
import { Alert } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { CartScreenView } from '@/components/CartScreenView';
import { useCart } from '@/providers/CartProvider';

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
      ? 'تعذرت مزامنة بعض عناصر سلة الزائر؛ بقيت محفوظة على هذا الجهاز.'
      : 'Some guest cart items could not sync and remain saved on this device.'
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
                  void cart.setQuantity(productId, quantity, true).catch(() => {
                    Alert.alert(
                      isArabic ? 'تعذر تحديث السلة' : 'Cart update failed',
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
          isArabic
            ? 'تحقق من التوفر وحاول مرة أخرى.'
            : 'Check availability and try again.',
        );
      }
    },
    [cart, isArabic],
  );

  const removeProduct = useCallback(
    async (productId: string) => {
      try {
        await cart.removeProduct(productId);
      } catch {
        Alert.alert(
          isArabic ? 'تعذر إزالة المنتج' : 'Could not remove item',
        );
      }
    },
    [cart, isArabic],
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
