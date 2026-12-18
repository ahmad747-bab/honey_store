type Locale = 'ar' | 'en';
export type CartFeedbackKind = 'success' | 'warning' | 'error' | 'info';

const messages: Record<Locale, Record<string, string>> = {
  ar: {
    CART_CONNECTION_FAILED: 'تعذر الاتصال، تحقق من الإنترنت وحاول مجدداً.',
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
    CART_CONNECTION_FAILED: 'Could not connect. Check your internet connection and try again.',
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

function isNetworkFailure(error: unknown): boolean {
  if (errorCode(error) === 'NETWORK_ERROR') return true;
  if (!error || typeof error !== 'object' || !('message' in error)) return false;
  const message = error.message;
  return typeof message === 'string' &&
    /failed to fetch|fetch failed|network request failed|networkerror|load failed/i.test(message);
}

export function cartActionMessage(error: unknown, locale: Locale): string {
  const code = errorCode(error);
  if (isNetworkFailure(error)) return messages[locale].CART_CONNECTION_FAILED;
  return (code && messages[locale][code]) ||
    (locale === 'ar'
      ? messages.ar.CART_ERROR
      : messages.en.CART_ERROR);
}

export function cartAddSuccessMessage(
  action: 'added' | 'increased',
  locale: Locale,
): string {
  if (action === 'increased') {
    return locale === 'ar'
      ? 'المنتج موجود في السلة، تمت زيادة الكمية.'
      : 'The product was already in your cart; its quantity was increased.';
  }
  return locale === 'ar'
    ? 'تمت إضافة المنتج إلى السلة بنجاح.'
    : 'The product was added to your cart.';
}

export function cartQuantityUpdatedMessage(locale: Locale): string {
  return locale === 'ar'
    ? 'تم تحديث كمية المنتج.'
    : 'The product quantity was updated.';
}

export function cartItemRemovedMessage(locale: Locale): string {
  return locale === 'ar'
    ? 'تمت إزالة المنتج من السلة.'
    : 'The product was removed from your cart.';
}

export function cartFeedbackKind(error: unknown): CartFeedbackKind {
  const code = errorCode(error);
  if (
    code &&
    [
      'PRICE_CHANGED',
      'PRICE_UNVERIFIED',
      'PRICE_UNAVAILABLE',
      'STOCK_UNKNOWN',
      'OUT_OF_STOCK',
      'INSUFFICIENT_STOCK',
      'PRODUCT_UNAVAILABLE',
      'PRODUCT_INACTIVE',
      'PRODUCT_NOT_FOUND',
      'INVALID_QUANTITY',
    ].includes(code)
  ) {
    return 'warning';
  }
  if (code && ['CART_NOT_READY', 'CART_ACTION_IN_PROGRESS'].includes(code)) {
    return 'info';
  }
  return 'error';
}

export function logCartActionFailure(error: unknown, action: string): void {
  if (cartFeedbackKind(error) !== 'error') return;
  const errorType =
    error instanceof Error ? error.name : typeof error;
  const code = errorCode(error);
  console.info('[HoneyFlow cart]', {
    action,
    errorType,
    code: code ?? 'UNCLASSIFIED',
  });
}

export function isCartActionInProgress(error: unknown): boolean {
  return errorCode(error) === 'CART_ACTION_IN_PROGRESS';
}
