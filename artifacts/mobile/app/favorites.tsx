import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { getGetWishlistQueryKey, useGetWishlist, useRemoveWishlistItem, type CatalogProduct } from '@workspace/api-client-react';
import { router } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { CartActionToast, useCartFeedback } from '@/components/CartActionToast';
import { HoneyProductCard } from '@/components/HoneyProductCard';
import { PressableScale } from '@/components/motion/PressableScale';
import { Reveal } from '@/components/motion/Reveal';
import { PerkButton, PerkMessage, PerkScreen, usePerkText } from '@/components/PerkScreen';
import { useColors } from '@/hooks/useColors';
import { cartActionMessage, cartAddSuccessMessage, cartFeedbackKind } from '@/lib/cart-errors';
import { useAuth } from '@/providers/AuthProvider';
import { useCart } from '@/providers/CartProvider';

/** The products the person marked with a heart. */
export default function FavoritesScreen() {
  const colors = useColors();
  const { t, locale, row } = usePerkText();
  const { accessToken } = useAuth();
  const queryClient = useQueryClient();
  const wishlist = useGetWishlist({ query: { enabled: Boolean(accessToken) } });
  const remove = useRemoveWishlistItem();
  const cart = useCart();
  const toast = useCartFeedback();

  const unlike = async (product: CatalogProduct) => {
    try {
      await remove.mutateAsync({ params: { productId: product.id } });
      await queryClient.invalidateQueries({ queryKey: getGetWishlistQueryKey() });
    } catch {
      toast.showCartFeedback(t('ما زبطت. جرّب مرة ثانية.', 'That did not work. Please try again.'), 'error');
    }
  };
  const addToCart = async (product: CatalogProduct) => {
    try {
      toast.showCartFeedback(cartAddSuccessMessage(await cart.addProduct(product.id), locale), 'success');
    } catch (error) {
      toast.showCartFeedback(cartActionMessage(error, locale), cartFeedbackKind(error));
    }
  };

  let content;
  if (!accessToken) {
    content = (
      <PerkMessage body={t('ادخل لحسابك لتشوف المنتجات اللي حبّيتها.', 'Sign in to see the products you liked.')} icon="heart-outline" testID="favorites-guest" title={t('المفضلة بحسابك', 'Your favourites')}>
        <PerkButton icon="login" label={t('تسجيل الدخول', 'Sign in')} onPress={() => router.push({ pathname: '/login', params: { lang: locale } })} testID="favorites-login" />
      </PerkMessage>
    );
  } else if (wishlist.isPending) {
    content = <ActivityIndicator color={colors.primary} size="large" style={{ marginTop: 120 }} />;
  } else if (!wishlist.data) {
    content = (
      <PerkMessage body={t('تأكد من الإنترنت وجرّب مرة ثانية.', 'Check your connection and try again.')} icon="wifi-off" testID="favorites-error" title={t('ما قدرنا نفتح المفضلة', 'We could not open your favourites')}>
        <PerkButton busy={wishlist.isRefetching} icon="refresh" label={t('جرّب مرة ثانية', 'Try again')} onPress={() => void wishlist.refetch()} testID="favorites-retry" />
      </PerkMessage>
    );
  } else if (wishlist.data.products.length === 0) {
    content = (
      <PerkMessage body={t('اضغط القلب بصفحة أي منتج، وبتلاقيه هون.', 'Tap the heart on any product and you will find it here.')} icon="heart-plus-outline" testID="favorites-empty" title={t('لسا ما حبّيت شي', 'Nothing here yet')}>
        <PerkButton icon="shopping-outline" label={t('تصفّح المنتجات', 'Browse products')} onPress={() => router.push('/home')} testID="favorites-browse" />
      </PerkMessage>
    );
  } else {
    content = (
      <View style={[styles.grid, { flexDirection: row }]}>
        {wishlist.data.products.map((product, i) => (
          <Reveal index={Math.min(i, 5)} key={product.id} style={styles.cell}>
            <HoneyProductCard
              cartPending={cart.pendingProductIds.includes(product.id)}
              locale={locale}
              onAddToCart={() => void addToCart(product)}
              onOpen={() => router.push({ pathname: '/home', params: { lang: locale, productId: product.id, productSlug: product.slug } })}
              product={product}
              professionalAccess={product.professionalPrice != null}
            />
            <PressableScale
              accessibilityLabel={t(`شيل ${product.nameAr} من المفضلة`, `Remove ${product.nameEn} from favourites`)}
              accessibilityRole="button"
              disabled={remove.isPending}
              onPress={() => void unlike(product)}
              style={styles.heart}
              testID={`favorite-remove-${product.slug}`}
            >
              <MaterialCommunityIcons color="#b91c1c" name="heart" size={19} />
            </PressableScale>
          </Reveal>
        ))}
      </View>
    );
  }

  return (
    <PerkScreen
      onRefresh={accessToken ? () => void wishlist.refetch() : undefined}
      overlay={<CartActionToast feedback={toast.feedback} locale={locale} onDismiss={toast.clearCartFeedback} />}
      refreshing={wishlist.isRefetching}
      testID="favorites"
      title={t('المفضلة', 'Favourites')}
    >
      {content}
    </PerkScreen>
  );
}

const styles = StyleSheet.create({
  grid: { flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 14 },
  cell: { width: '48.2%' },
  heart: { position: 'absolute', top: 18, left: 18, width: 34, height: 34, borderRadius: 17, backgroundColor: '#ffffff', alignItems: 'center', justifyContent: 'center' },
});
