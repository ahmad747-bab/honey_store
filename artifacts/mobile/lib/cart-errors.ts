type Locale = 'ar' | 'en';

const messages: Record<Locale, Record<string, string>> = {
  ar: {
    PRICE_CHANGED: 'تغيّر السعر. راجع السعر الحالي قبل المتابعة.',
    PRICE_UNVERIFIED: 'تعذر التحقق من عملة السعر.',
    PRICE_UNAVAILABLE: 'سعر المنتج غير متاح حاليًا.',
    STOCK_UNKNOWN: 'تعذر تأكيد المخزون.',
    OUT_OF_STOCK: 'المنتج غير متوفر حاليًا.',
    INSUFFICIENT_STOCK: 'الكمية المطلوبة تتجاوز المخزون المتاح.',
    PRODUCT_UNAVAILABLE: 'المنتج غير متاح للشراء حاليًا.',
    PRODUCT_INACTIVE: 'المنتج غير متاح للشراء حاليًا.',
    PRODUCT_NOT_FOUND: 'المنتج غير متاح للشراء حاليًا.',
    CART_NOT_READY: 'جارٍ تجهيز السلة. حاول مرة أخرى بعد لحظات.',
    CART_ACTION_IN_PROGRESS: 'جارٍ تحديث هذا المنتج. انتظر لحظات ثم حاول مجددًا.',
    CART_ITEM_NOT_FOUND: 'لم يعد المنتج موجودًا في السلة. حدّث السلة وحاول مجددًا.',
    GUEST_CART_SAVE_FAILED: 'تعذر حفظ التغيير على هذا الجهاز. لم تتغير السلة.',
    INVALID_QUANTITY: 'أدخل كمية صحيحة للمنتج.',
    CART_PREVIEW_FAILED: 'تعذر التحقق من المنتج الآن. تحقق من الاتصال وحاول مجددًا.',
    CART_LOAD_FAILED: 'تعذر تحميل السلة. تحقق من الاتصال وحاول مجددًا.',
    CART_REMOVE_FAILED: 'تعذر إزالة المنتج. حاول مرة أخرى.',
    CART_ERROR: 'تعذر تحديث السلة. تحقق من الاتصال والتوفر وحاول مرة أخرى.',
  },
  en: {
    PRICE_CHANGED: 'The price changed. Review the current price before continuing.',
    PRICE_UNVERIFIED: 'The price currency could not be verified.',
    PRICE_UNAVAILABLE: 'This product’s price is currently unavailable.',
    STOCK_UNKNOWN: 'Stock could not be confirmed.',
    OUT_OF_STOCK: 'This product is currently out of stock.',
    INSUFFICIENT_STOCK: 'The requested quantity exceeds available stock.',
    PRODUCT_UNAVAILABLE: 'This product is not currently available to order.',
    PRODUCT_INACTIVE: 'This product is not currently available to order.',
    PRODUCT_NOT_FOUND: 'This product is not currently available to order.',
    CART_NOT_READY: 'Your cart is still loading. Try again in a moment.',
    CART_ACTION_IN_PROGRESS: 'This product is being updated. Wait a moment and try again.',
    CART_ITEM_NOT_FOUND: 'This item is no longer in the cart. Refresh and try again.',
    GUEST_CART_SAVE_FAILED: 'The change could not be saved on this device. The cart was not changed.',
    INVALID_QUANTITY: 'Enter a valid quantity for this product.',
    CART_PREVIEW_FAILED: 'The product could not be checked. Check your connection and retry.',
    CART_LOAD_FAILED: 'Your cart could not be loaded. Check your connection and retry.',
    CART_REMOVE_FAILED: 'The item could not be removed. Please try again.',
    CART_ERROR: 'The cart could not be updated. Check connection and availability, then retry.',
  },
};

function errorCode(error: unknown): string | null {
  if (!error || typeof error !== 'object') return null;
  if ('code' in error && typeof error.code === 'string') return error.code;
  if ('data' in error && error.data && typeof error.data === 'object' &&
      'code' in error.data && typeof error.data.code === 'string') {
    return error.data.code;
  }
  return null;
}

export function cartActionMessage(error: unknown, locale: Locale): string {
  const code = errorCode(error);
  return (code && messages[locale][code]) ||
    (locale === 'ar'
      ? messages.ar.CART_ERROR
      : messages.en.CART_ERROR);
}

export function cartAddedMessage(locale: Locale): string {
  return locale === 'ar'
    ? 'تمت إضافة المنتج إلى السلة.'
    : 'The product was added to your cart.';
}

export function isCartActionInProgress(error: unknown): boolean {
  return errorCode(error) === 'CART_ACTION_IN_PROGRESS';
}
