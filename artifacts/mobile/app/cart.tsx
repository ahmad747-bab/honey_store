import { useAppPreferences } from '@/providers/AppPreferencesProvider';
import { useCallback } from 'react';
import { Alert } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { CartScreenView } from '@/components/CartScreenView';
import { CartActionToast, useCartFeedback } from '@/components/CartActionToast';
import { useCart } from '@/providers/CartProvider';
import {
  cartActionMessage,
  cartFeedbackKind,
  cartItemRemovedMessage,
  isCartActionInProgress,
  cartQuantityUpdatedMessage,
  logCartActionFailure,
} from '@/lib/cart-errors';
import { nextCartQuantity } from '@/lib/cart-quantity';

export default function CartScreen() {
  const { lang } = useLocalSearchParams<{ lang?: string }>();
  const { locale } = useAppPreferences();
  const isArabic = locale === 'ar';
  const cart = useCart();
  const cartFeedback = useCartFeedback();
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
          GUEST_CART_MERGE_FAILED: 'تعذر دمج السلة مع الحساب؛ بقيت العناصر محفوظة على الجهاز. اضغط إعادة المحاولة.',
        }[cart.notice] ?? 'تعذر تحديث سلة الضيف. بقيت العناصر المحفوظة على الجهاز دون تغيير.'
      : {
          GUEST_CART_RESTORE_FAILED: 'The saved guest cart could not be restored on this device.',
          GUEST_CART_REFRESH_FAILED: 'Prices and availability could not be refreshed; cart items remain saved on this device.',
          GUEST_CART_MERGE_FAILED: 'The guest cart could not be merged into your account. Items remain saved on this device; tap Try again.',
        }[cart.notice] ?? 'The guest cart could not be updated. Saved items remain unchanged on this device.'
    : null;

  const changeQuantity = useCallback(
    async (productId: string, quantity: number) => {
      try {
        await cart.setQuantity(productId, quantity);
        cartFeedback.showCartFeedback(
          cartQuantityUpdatedMessage(locale),
          'success',
        );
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
                  void cart.setQuantity(productId, quantity, true).then(() => {
                    cartFeedback.showCartFeedback(
                      cartQuantityUpdatedMessage(locale),
                      'success',
                    );
                  }).catch((error) => {
                    if (!isCartActionInProgress(error)) {
                      logCartActionFailure(error, 'confirm-price-and-quantity');
                      cartFeedback.showCartFeedback(
                        cartActionMessage(error, locale),
                        cartFeedbackKind(error),
                      );
                    }
                  });
                },
              },
            ],
          );
          return;
        }
        if (!isCartActionInProgress(error)) {
          logCartActionFailure(error, 'set-quantity');
          cartFeedback.showCartFeedback(
            cartActionMessage(error, locale),
            cartFeedbackKind(error),
          );
        }
      }
    },
    [cart, cartFeedback, isArabic, locale],
  );

  const removeProduct = useCallback(
    async (productId: string) => {
      try {
        await cart.removeProduct(productId);
        cartFeedback.showCartFeedback(
          cartItemRemovedMessage(locale),
          'success',
        );
      } catch (error) {
        if (!isCartActionInProgress(error)) {
          logCartActionFailure(error, 'remove-product');
          cartFeedback.showCartFeedback(
            cartActionMessage(error, locale),
            cartFeedbackKind(error),
          );
        }
      }
    },
    [cart, cartFeedback, locale],
  );

  return (
    <>
    <CartScreenView
      cart={cart.cart}
      error={cartError}
      isLoading={cart.isLoading}
      locale={locale}
      notice={cartNotice}
      showNoticeRetry={cart.notice === 'GUEST_CART_MERGE_FAILED'}
      pendingProductIds={cart.pendingProductIds}
      onDecrease={(productId) => {
        const item = cart.items.find((entry) => entry.productId === productId);
        if (item) {
          void changeQuantity(
            productId,
            nextCartQuantity(item.quantity, -1),
          );
        }
      }}
      onIncrease={(productId) => {
        const item = cart.items.find((entry) => entry.productId === productId);
        if (item) {
          void changeQuantity(
            productId,
            nextCartQuantity(item.quantity, 1),
          );
        }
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
    <CartActionToast
      feedback={cartFeedback.feedback}
      locale={locale}
      onDismiss={cartFeedback.clearCartFeedback}
    />
    </>
  );
}
