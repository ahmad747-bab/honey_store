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
import {
  parseSypMinorUnits,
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
import {
  createCartActionGate,
  createSerialQueue,
  cartQuantityBlocker,
  recalculateGuestCart,
  removeCartEntry,
  replaceCartEntry,
} from '@/lib/cart-quantity';
import {
  createGuestCartMergeGate,
  runGuestCartMerge,
} from '@/lib/guest-cart-merge';

const GUEST_CART_KEY = 'honeyflow.cart.guest.v1';

export type CartAddAction = 'added' | 'increased';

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
  pendingProductIds: string[];
  error: string | null;
  notice: string | null;
  addProduct: (
    productId: string,
    quantity?: number,
  ) => Promise<CartAddAction>;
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

function applyGuestPriceSnapshots(
  cart: CartResult,
  lines: GuestCartLineRequest[],
): CartResult {
  const snapshots = new Map(
    lines.map((line) => [line.productId, line.priceSnapshotSyp]),
  );
  return {
    ...cart,
    items: cart.items.map((entry) => {
      const snapshot = snapshots.get(entry.productId);
      if (snapshot === undefined) return entry;
      const currentMinor =
        entry.unitPriceSyp === null
          ? null
          : parseSypMinorUnits(entry.unitPriceSyp);
      const snapshotMinor =
        snapshot === null ? null : parseSypMinorUnits(snapshot);
      const priceChanged =
        currentMinor !== null &&
        currentMinor > 0n &&
        snapshotMinor !== currentMinor;
      const issueCodes: CartEntry['issueCodes'] = entry.issueCodes.filter(
        (code) => code !== 'PRICE_CHANGED',
      );
      if (priceChanged) issueCodes.push('PRICE_CHANGED');
      return { ...entry, priceChanged, issueCodes };
    }),
  };
}

function apiErrorCode(error: unknown): string {
  if (!error || typeof error !== 'object') return 'CART_ERROR';
  if (
    'message' in error &&
    typeof error.message === 'string' &&
    /failed to fetch|fetch failed|network request failed|networkerror|load failed/i.test(
      error.message,
    )
  ) {
    return 'NETWORK_ERROR';
  }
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
  const guestPreviewRef = useRef(guestPreview);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [pendingProductIds, setPendingProductIds] = useState<string[]>([]);
  const guestPreviewKeyRef = useRef('');
  const guestPreviewRequestKeyRef = useRef<string | null>(null);
  const pendingProductActionsRef = useRef(createCartActionGate());
  const guestMutationQueueRef = useRef(createSerialQueue());
  const mergeAttemptRef = useRef(createGuestCartMergeGate());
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

  const commitGuestPreview = useCallback((next: CartResult) => {
    guestPreviewRef.current = next;
    setGuestPreview(next);
  }, []);

  const beginProductAction = useCallback((productId: string) => {
    if (!pendingProductActionsRef.current.begin(productId)) return false;
    setPendingProductIds(pendingProductActionsRef.current.snapshot());
    return true;
  }, []);

  const endProductAction = useCallback((productId: string) => {
    pendingProductActionsRef.current.finish(productId);
    setPendingProductIds(pendingProductActionsRef.current.snapshot());
  }, []);

  const runGuestMutation = useCallback(async <T,>(
    operation: () => Promise<T>,
  ): Promise<T> => {
    return guestMutationQueueRef.current.run(operation);
  }, []);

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
    if (lines.length === 0) {
      await AsyncStorage.removeItem(GUEST_CART_KEY);
    } else {
      await AsyncStorage.setItem(GUEST_CART_KEY, JSON.stringify(lines));
    }
    guestLinesRef.current = lines;
    setGuestLines(lines);
  }, []);

  const requestGuestPreview = useCallback(
    async (lines: GuestCartLineRequest[]) => {
      if (lines.length === 0) return emptyCart();
      return previewMutation.mutateAsync({
        data: { items: lines },
      });
    },
    [previewMutation],
  );

  const previewLines = useCallback(
    async (lines: GuestCartLineRequest[]) => {
      const requestedKey = guestLinesKey(lines);
      if (lines.length === 0) {
        if (guestLinesRef.current.length === 0) {
          guestPreviewKeyRef.current = requestedKey;
          commitGuestPreview(emptyCart());
        }
        return emptyCart();
      }
      const result = await requestGuestPreview(lines);
      if (guestLinesKey(guestLinesRef.current) === requestedKey) {
        guestPreviewKeyRef.current = requestedKey;
        commitGuestPreview(result);
      }
      return result;
    },
    [commitGuestPreview, requestGuestPreview],
  );

  useEffect(() => {
    if (!guestReady || accessToken || !isSessionReady) return;
    const linesKey = guestLinesKey(guestLines);
    if (guestPreviewKeyRef.current === linesKey) {
      guestPreviewRequestKeyRef.current = null;
      return;
    }
    // This effect reruns on every render; ask the server once per cart content.
    if (guestPreviewRequestKeyRef.current === linesKey) return;
    guestPreviewRequestKeyRef.current = linesKey;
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
    if (!mergeAttemptRef.current.begin(mergeId, accessToken)) return;
    setSyncNotice(null);
    void runGuestCartMerge(
      () =>
        mergeMutation.mutateAsync({
          data: {
            mergeId,
            items: guestLines,
          },
        }),
      async () => {
        await saveGuestLines([]);
        commitGuestPreview(emptyCart());
        await queryClient.invalidateQueries({
          queryKey: getGetCartQueryKey(),
        });
        await queryClient.invalidateQueries({
          queryKey: getGetCheckoutSummaryQueryKey(),
        });
      },
      () => {
        setSyncNotice('GUEST_CART_MERGE_FAILED');
      },
    );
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
      if (!Number.isSafeInteger(quantity) || quantity < 1) {
        throw new CartActionError(
          'INVALID_QUANTITY',
          'Enter a valid product quantity.',
        );
      }
      if (!beginProductAction(productId)) {
        throw new CartActionError(
          'CART_ACTION_IN_PROGRESS',
          'A cart action is already in progress for this product.',
        );
      }
      try {
        if (accessToken) {
          try {
            const result = await addMutation.mutateAsync({
              data: { productId, quantity },
            });
            queryClient.setQueryData<CartResult>(
              getGetCartQueryKey(),
              (current) =>
                current ? replaceCartEntry(current, result.item) : current,
            );
            await Promise.all([
              queryClient.invalidateQueries({
                queryKey: getGetCartQueryKey(),
              }),
              queryClient.invalidateQueries({
                queryKey: getGetCheckoutSummaryQueryKey(),
              }),
            ]);
            return result.action;
          } catch (error) {
            throw new CartActionError(
              apiErrorCode(error),
              'This item could not be added to the cart.',
            );
          }
        }

        return await runGuestMutation(async (): Promise<CartAddAction> => {
          if (!guestReady) {
            throw new CartActionError(
              'CART_NOT_READY',
              'The saved guest cart is still loading.',
            );
          }
          const current = guestLinesRef.current;
          const existing = current.find(
            (line) => line.productId === productId,
          );
          const previousQuantity = existing?.quantity ?? 0;
          const nextQuantity = previousQuantity + quantity;
          const next = existing
            ? current.map((line) =>
                line.productId === productId
                  ? { ...line, quantity: nextQuantity }
                  : line,
              )
            : [
                ...current,
                { productId, quantity, priceSnapshotSyp: null },
              ];
          const preview = await requestGuestPreview(next);
          const addedEntry = preview.items.find(
            (item) => item.productId === productId,
          );
          const blocker = cartQuantityBlocker(
            addedEntry,
            previousQuantity,
            nextQuantity,
          );
          if (blocker) {
            throw new CartActionError(
              blocker,
              'The requested product quantity is not available.',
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
          try {
            await saveGuestLines(nextWithSnapshots);
          } catch {
            throw new CartActionError(
              'GUEST_CART_SAVE_FAILED',
              'The guest cart could not be saved on this device.',
            );
          }
          guestPreviewKeyRef.current = guestLinesKey(nextWithSnapshots);
          commitGuestPreview(
            applyGuestPriceSnapshots(preview, nextWithSnapshots),
          );
          return existing ? 'increased' : 'added';
        });
      } catch (error) {
        if (error instanceof CartActionError) throw error;
        const code = apiErrorCode(error);
        throw new CartActionError(
          code === 'CART_ERROR' ? 'CART_PREVIEW_FAILED' : code,
          'The item could not be checked against the current catalog.',
        );
      } finally {
        endProductAction(productId);
      }
    },
    [
      accessToken,
      addMutation,
      beginProductAction,
      endProductAction,
      guestReady,
      queryClient,
      requestGuestPreview,
      runGuestMutation,
      saveGuestLines,
    ],
  );

  const setQuantity = useCallback(
    async (
      productId: string,
      quantity: number,
      acceptPriceChange = false,
    ) => {
      if (!Number.isFinite(quantity)) {
        throw new CartActionError(
          'INVALID_QUANTITY',
          'Enter a valid product quantity.',
        );
      }
      const safeQuantity = Math.max(1, Math.floor(quantity));
      if (!beginProductAction(productId)) {
        throw new CartActionError(
          'CART_ACTION_IN_PROGRESS',
          'A cart action is already in progress for this product.',
        );
      }
      try {
        if (accessToken) {
          try {
            const result = await updateMutation.mutateAsync({
              data: {
                productId,
                quantity: safeQuantity,
                acceptPriceChange,
              },
            });
            queryClient.setQueryData<CartResult>(
              getGetCartQueryKey(),
              (current) =>
                current ? replaceCartEntry(current, result.item) : current,
            );
            await Promise.all([
              queryClient.invalidateQueries({
                queryKey: getGetCartQueryKey(),
              }),
              queryClient.invalidateQueries({
                queryKey: getGetCheckoutSummaryQueryKey(),
              }),
            ]);
          } catch (error) {
            throw new CartActionError(
              apiErrorCode(error),
              'The cart quantity could not be updated.',
            );
          }
          return;
        }

        await runGuestMutation(async () => {
          const current = guestLinesRef.current;
          const previousLine = current.find(
            (line) => line.productId === productId,
          );
          if (!previousLine) {
            throw new CartActionError(
              'CART_ITEM_NOT_FOUND',
              'This item is no longer in the cart.',
            );
          }
          const next = current.map((line) =>
            line.productId === productId
              ? { ...line, quantity: safeQuantity }
              : line,
          );

          if (safeQuantity < previousLine.quantity) {
            try {
              await saveGuestLines(next);
            } catch {
              throw new CartActionError(
                'GUEST_CART_SAVE_FAILED',
                'The guest cart could not be saved on this device.',
              );
            }
            commitGuestPreview(
              recalculateGuestCart(
                guestPreviewRef.current,
                productId,
                safeQuantity,
              ),
            );
            return;
          }

          const preview = await requestGuestPreview(next);
          const entry = preview.items.find(
            (item) => item.productId === productId,
          );
          const blocker = cartQuantityBlocker(
            entry,
            previousLine.quantity,
            safeQuantity,
            acceptPriceChange,
          );
          if (blocker) {
            throw new CartActionError(
              blocker,
              'The requested product quantity is not available.',
            );
          }
          const nextWithSnapshots = next.map((line) =>
            line.productId === productId
              ? {
                  ...line,
                  priceSnapshotSyp: acceptPriceChange
                    ? entry?.unitPriceSyp ?? null
                    : line.priceSnapshotSyp,
                }
              : line,
          );
          try {
            await saveGuestLines(nextWithSnapshots);
          } catch {
            throw new CartActionError(
              'GUEST_CART_SAVE_FAILED',
              'The guest cart could not be saved on this device.',
            );
          }
          guestPreviewKeyRef.current = guestLinesKey(nextWithSnapshots);
          commitGuestPreview(
            applyGuestPriceSnapshots(preview, nextWithSnapshots),
          );
        });
      } catch (error) {
        if (error instanceof CartActionError) throw error;
        const code = apiErrorCode(error);
        throw new CartActionError(
          code === 'CART_ERROR' ? 'CART_PREVIEW_FAILED' : code,
          'The cart quantity could not be checked against the catalog.',
        );
      } finally {
        endProductAction(productId);
      }
    },
    [
      accessToken,
      beginProductAction,
      endProductAction,
      commitGuestPreview,
      queryClient,
      requestGuestPreview,
      runGuestMutation,
      saveGuestLines,
      updateMutation,
    ],
  );

  const removeProduct = useCallback(
    async (productId: string) => {
      if (!beginProductAction(productId)) {
        throw new CartActionError(
          'CART_ACTION_IN_PROGRESS',
          'A cart action is already in progress for this product.',
        );
      }
      try {
        if (accessToken) {
          try {
            await removeMutation.mutateAsync({ params: { productId } });
            queryClient.setQueryData<CartResult>(
              getGetCartQueryKey(),
              (current) => (current ? removeCartEntry(current, productId) : current),
            );
            await Promise.all([
              queryClient.invalidateQueries({
                queryKey: getGetCartQueryKey(),
              }),
              queryClient.invalidateQueries({
                queryKey: getGetCheckoutSummaryQueryKey(),
              }),
            ]);
          } catch (error) {
            const code = apiErrorCode(error);
            throw new CartActionError(
              code === 'CART_ERROR' ? 'CART_REMOVE_FAILED' : code,
              'This item could not be removed.',
            );
          }
          return;
        }

        await runGuestMutation(async () => {
          const current = guestLinesRef.current;
          const previousLine = current.find(
            (line) => line.productId === productId,
          );
          if (!previousLine) return;
          const next = current.filter(
            (line) => line.productId !== productId,
          );
          try {
            await saveGuestLines(next);
          } catch {
            throw new CartActionError(
              'GUEST_CART_SAVE_FAILED',
              'The guest cart could not be saved on this device.',
            );
          }
          commitGuestPreview(
            recalculateGuestCart(guestPreviewRef.current, productId, null),
          );
        });
      } finally {
        endProductAction(productId);
      }
    },
    [
      accessToken,
      beginProductAction,
      endProductAction,
      commitGuestPreview,
      queryClient,
      removeMutation,
      runGuestMutation,
      saveGuestLines,
    ],
  );

  const refresh = useCallback(async () => {
    if (accessToken) {
      if (
        syncNotice === 'GUEST_CART_MERGE_FAILED' &&
        guestLinesRef.current.length > 0
      ) {
        mergeAttemptRef.current.reset();
        setSyncNotice(null);
        setGuestLines([...guestLinesRef.current]);
      }
      await getCartQuery.refetch();
    } else {
      await previewLines(guestLinesRef.current);
    }
  }, [accessToken, getCartQuery, previewLines, syncNotice]);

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
      pendingProductIds,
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
      pendingProductIds,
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
