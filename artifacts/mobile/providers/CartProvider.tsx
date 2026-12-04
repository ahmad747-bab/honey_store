import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  getGetCartQueryKey,
  getGetCheckoutSummaryQueryKey,
  useAddCartItem,
  useGetCart,
  useMergeGuestCart,
  usePreviewGuestCart,
  useRemoveCartItem,
  useUpdateCartItem,
} from '@workspace/api-client-react';
import type {
  CartEntry,
  CartResult,
  GuestCartLineRequest,
} from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useAuth } from '@/providers/AuthProvider';

const GUEST_CART_KEY = 'honeyflow.cart.guest.v1';

export class CartActionError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'CartActionError';
  }
}

type CartContextValue = {
  cart: CartResult | null;
  items: CartEntry[];
  itemCount: number;
  isLoading: boolean;
  isAuthenticated: boolean;
  error: string | null;
  notice: string | null;
  addProduct: (productId: string, quantity?: number) => Promise<void>;
  setQuantity: (
    productId: string,
    quantity: number,
    acceptPriceChange?: boolean,
  ) => Promise<void>;
  removeProduct: (productId: string) => Promise<void>;
  refresh: () => Promise<void>;
};

const CartContext = createContext<CartContextValue | null>(null);

function emptyCart(): CartResult {
  return {
    items: [],
    itemCount: 0,
    currencyCode: 'SYP',
    subtotalSyp: null,
    discountSyp: '0.00',
    deliveryFeeSyp: null,
    totalSyp: null,
    checkoutAvailable: false,
  };
}

function parseGuestLines(value: string | null): GuestCartLineRequest[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item) => {
      if (
        !item ||
        typeof item !== 'object' ||
        !('productId' in item) ||
        !('quantity' in item) ||
        !('priceSnapshotSyp' in item)
      ) {
        return [];
      }
      const row = item as Record<string, unknown>;
      if (
        typeof row.productId !== 'string' ||
        !/^[0-9a-f-]{36}$/i.test(row.productId) ||
        typeof row.quantity !== 'number' ||
        !Number.isSafeInteger(row.quantity) ||
        row.quantity < 1 ||
        (row.priceSnapshotSyp !== null &&
          typeof row.priceSnapshotSyp !== 'string')
      ) {
        return [];
      }
      return [
        {
          productId: row.productId,
          quantity: row.quantity,
          priceSnapshotSyp: row.priceSnapshotSyp as string | null,
        },
      ];
    });
  } catch {
    return [];
  }
}

function mergeIdFor(lines: GuestCartLineRequest[]): string {
  const input = [...lines]
    .sort((left, right) => left.productId.localeCompare(right.productId))
    .map((line) => `${line.productId}:${line.quantity}`)
    .join('|');
  let hash = 14695981039346656037n;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= BigInt(input.charCodeAt(index));
    hash = BigInt.asUintN(64, hash * 1099511628211n);
  }
  return `guest-${hash.toString(16)}`;
}

function guestLinesKey(lines: GuestCartLineRequest[]): string {
  return [...lines]
    .sort((left, right) => left.productId.localeCompare(right.productId))
    .map(
      (line) =>
        `${line.productId}:${line.quantity}:${line.priceSnapshotSyp ?? ''}`,
    )
    .join('|');
}

function apiErrorCode(error: unknown): string {
  if (!error || typeof error !== 'object') return 'CART_ERROR';
  const data = 'data' in error ? error.data : null;
  if (data && typeof data === 'object' && 'code' in data) {
    return String(data.code);
  }
  return 'CART_ERROR';
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { accessToken, isSessionReady } = useAuth();
  const queryClient = useQueryClient();
  const [guestLines, setGuestLines] = useState<GuestCartLineRequest[]>([]);
  const guestLinesRef = useRef<GuestCartLineRequest[]>([]);
  const [guestReady, setGuestReady] = useState(false);
  const [guestPreview, setGuestPreview] = useState<CartResult>(emptyCart);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const guestPreviewKeyRef = useRef('');
  const mergeAttemptRef = useRef<{ mergeId: string; token: string } | null>(
    null,
  );
  const getCartQuery = useGetCart({
    query: {
      enabled: isSessionReady && Boolean(accessToken),
      staleTime: 20_000,
      retry: false,
    },
  });
  const addMutation = useAddCartItem();
  const updateMutation = useUpdateCartItem();
  const removeMutation = useRemoveCartItem();
  const previewMutation = usePreviewGuestCart();
  const mergeMutation = useMergeGuestCart();

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(GUEST_CART_KEY)
      .then((stored) => {
        if (!mounted) return;
        const lines = parseGuestLines(stored);
        guestLinesRef.current = lines;
        setGuestLines(lines);
      })
      .catch(() => {
        if (mounted) setSyncNotice('GUEST_CART_RESTORE_FAILED');
      })
      .finally(() => {
        if (mounted) setGuestReady(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const saveGuestLines = useCallback(async (lines: GuestCartLineRequest[]) => {
    guestLinesRef.current = lines;
    setGuestLines(lines);
    if (lines.length === 0) {
      await AsyncStorage.removeItem(GUEST_CART_KEY);
    } else {
      await AsyncStorage.setItem(GUEST_CART_KEY, JSON.stringify(lines));
    }
  }, []);

  const previewLines = useCallback(
    async (lines: GuestCartLineRequest[]) => {
      guestPreviewKeyRef.current = guestLinesKey(lines);
      if (lines.length === 0) {
        setGuestPreview(emptyCart());
        return emptyCart();
      }
      const result = await previewMutation.mutateAsync({
        data: { items: lines },
      });
      setGuestPreview(result);
      return result;
    },
    [previewMutation],
  );

  useEffect(() => {
    if (!guestReady || accessToken || !isSessionReady) return;
    const linesKey = guestLinesKey(guestLines);
    if (guestPreviewKeyRef.current === linesKey) return;
    guestPreviewKeyRef.current = linesKey;
    void previewLines(guestLines).catch(() => {
      setSyncNotice('GUEST_CART_REFRESH_FAILED');
    });
  }, [accessToken, guestLines, guestReady, isSessionReady, previewLines]);

  useEffect(() => {
    if (
      !guestReady ||
      !isSessionReady ||
      !accessToken ||
      guestLines.length === 0
    ) {
      return;
    }
    const mergeId = mergeIdFor(guestLines);
    if (
      mergeAttemptRef.current?.mergeId === mergeId &&
      mergeAttemptRef.current.token === accessToken
    ) {
      return;
    }
    mergeAttemptRef.current = { mergeId, token: accessToken };
    setSyncNotice(null);
    mergeMutation
      .mutateAsync({
        data: {
          mergeId,
          items: guestLines,
        },
      })
      .then(async () => {
        await saveGuestLines([]);
        setGuestPreview(emptyCart());
        await queryClient.invalidateQueries({
          queryKey: getGetCartQueryKey(),
        });
        await queryClient.invalidateQueries({
          queryKey: getGetCheckoutSummaryQueryKey(),
        });
      })
      .catch(() => {
        setSyncNotice('GUEST_CART_MERGE_FAILED');
      })
      .finally(() => undefined);
  }, [
    accessToken,
    guestLines,
    guestReady,
    isSessionReady,
    mergeMutation,
    queryClient,
    saveGuestLines,
  ]);

  const addProduct = useCallback(
    async (productId: string, quantity = 1) => {
      const safeQuantity = Math.max(1, Math.floor(quantity));
      if (accessToken) {
        try {
          await addMutation.mutateAsync({
            data: { productId, quantity: safeQuantity },
          });
          await queryClient.invalidateQueries({
            queryKey: getGetCartQueryKey(),
          });
        } catch (error) {
          throw new CartActionError(
            apiErrorCode(error),
            'This item could not be added to the cart.',
          );
        }
        return;
      }

      if (!guestReady) {
        throw new CartActionError(
          'CART_NOT_READY',
          'The saved guest cart is still loading.',
        );
      }
      const current = guestLinesRef.current;
      const existing = current.find((line) => line.productId === productId);
      const next = existing
        ? current.map((line) =>
            line.productId === productId
              ? { ...line, quantity: line.quantity + safeQuantity }
              : line,
          )
        : [
            ...current,
            { productId, quantity: safeQuantity, priceSnapshotSyp: null },
          ];
      try {
        const preview = await previewLines(next);
        const addedEntry = preview.items.find(
          (item) => item.productId === productId,
        );
        if (
          !addedEntry ||
          addedEntry.availability === 'unavailable' ||
          addedEntry.issueCodes.includes('OUT_OF_STOCK') ||
          addedEntry.issueCodes.includes('INSUFFICIENT_STOCK')
        ) {
          throw new CartActionError(
            'PRODUCT_UNAVAILABLE',
            'This product is not currently available.',
          );
        }
        const nextWithSnapshots = next.map((line) => {
          const entry = preview.items.find(
            (item) => item.productId === line.productId,
          );
          const previousLine = current.find(
            (candidate) => candidate.productId === line.productId,
          );
          return {
            ...line,
            priceSnapshotSyp: previousLine
              ? previousLine.priceSnapshotSyp
              : entry?.unitPriceSyp ?? null,
          };
        });
        await saveGuestLines(nextWithSnapshots);
        await previewLines(nextWithSnapshots);
      } catch (error) {
        if (error instanceof CartActionError) throw error;
        throw new CartActionError(
          'CART_PREVIEW_FAILED',
          'The item could not be checked against the current catalog.',
        );
      }
    },
    [
      accessToken,
      addMutation,
      guestReady,
      previewLines,
      queryClient,
      saveGuestLines,
    ],
  );

  const setQuantity = useCallback(
    async (
      productId: string,
      quantity: number,
      acceptPriceChange = false,
    ) => {
      const safeQuantity = Math.floor(quantity);
      if (safeQuantity < 1) {
        await removeProduct(productId);
        return;
      }
      if (accessToken) {
        try {
          await updateMutation.mutateAsync({
            data: {
              productId,
              quantity: safeQuantity,
              acceptPriceChange,
            },
          });
          await queryClient.invalidateQueries({
            queryKey: getGetCartQueryKey(),
          });
        } catch (error) {
          throw new CartActionError(
            apiErrorCode(error),
            'The cart quantity could not be updated.',
          );
        }
        return;
      }

      const next = guestLinesRef.current.map((line) =>
        line.productId === productId
          ? { ...line, quantity: safeQuantity }
          : line,
      );
      const previousLine = guestLinesRef.current.find(
        (line) => line.productId === productId,
      );
      const preview = await previewLines(next);
      const entry = preview.items.find((item) => item.productId === productId);
      if (
        entry?.priceChanged &&
        safeQuantity > (previousLine?.quantity ?? 0) &&
        !acceptPriceChange
      ) {
        throw new CartActionError(
          'PRICE_CHANGED',
          'The current price changed. Confirm it before updating the quantity.',
        );
      }
      const nextWithSnapshot = next.map((line) =>
        line.productId === productId
          ? {
              ...line,
              priceSnapshotSyp: acceptPriceChange
                ? entry?.unitPriceSyp ?? null
                : line.priceSnapshotSyp,
            }
          : line,
      );
      await saveGuestLines(nextWithSnapshot);
      await previewLines(nextWithSnapshot);
    },
    [
      accessToken,
      previewLines,
      queryClient,
      saveGuestLines,
      updateMutation,
    ],
  );

  const removeProduct = useCallback(
    async (productId: string) => {
      if (accessToken) {
        try {
          await removeMutation.mutateAsync({ params: { productId } });
          await queryClient.invalidateQueries({
            queryKey: getGetCartQueryKey(),
          });
        } catch {
          throw new CartActionError(
            'CART_REMOVE_FAILED',
            'This item could not be removed.',
          );
        }
        return;
      }
      const next = guestLinesRef.current.filter(
        (line) => line.productId !== productId,
      );
      await saveGuestLines(next);
      await previewLines(next);
    },
    [accessToken, previewLines, queryClient, removeMutation, saveGuestLines],
  );

  const refresh = useCallback(async () => {
    if (accessToken) {
      await getCartQuery.refetch();
    } else {
      await previewLines(guestLinesRef.current);
    }
  }, [accessToken, getCartQuery, previewLines]);

  const cart =
    accessToken && isSessionReady
      ? syncNotice && guestLines.length > 0
        ? guestPreview
        : getCartQuery.data ?? null
      : guestReady
        ? guestPreview
        : null;
  const value = useMemo<CartContextValue>(
    () => ({
      cart,
      items: cart?.items ?? [],
      itemCount: cart?.itemCount ?? 0,
      isLoading:
        !isSessionReady ||
        (Boolean(accessToken) && getCartQuery.isLoading) ||
        (!accessToken && !guestReady),
      isAuthenticated: Boolean(accessToken),
      error:
        accessToken && getCartQuery.isError && !getCartQuery.data
          ? 'CART_LOAD_FAILED'
          : null,
      notice: syncNotice,
      addProduct,
      setQuantity,
      removeProduct,
      refresh,
    }),
    [
      accessToken,
      addProduct,
      cart,
      getCartQuery.isLoading,
      guestReady,
      isSessionReady,
      refresh,
      removeProduct,
      setQuantity,
      syncNotice,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used inside CartProvider.');
  return context;
}
