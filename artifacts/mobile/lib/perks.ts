import { customFetch, type CatalogProduct } from '@workspace/api-client-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/providers/AuthProvider';

/** Things only the app has: the honeycomb reward, the cabinet and the hidden royal offer. */
export type HiveReward = { id: string; percent: number; earnedAt: string; usedInOrder: string | null };

export type Hive = {
  enabled: boolean;
  cells: number;
  filled: number;
  ordersLeft: number;
  percent: number;
  ready: HiveReward | null;
  onTheWay: number;
  completed: number;
  rewards: HiveReward[];
  orders: Array<{ id: string; reference: string; createdAt: string }>;
};

export type JarProduct = {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  sizeLabelAr: string;
  sizeLabelEn: string;
  imageRef: string | null;
};

export type Jar = {
  id: string;
  product: (JarProduct & { available: boolean }) | null;
  spoonsPerDay: number;
  percentLeft: number;
  daysLeft: number;
  isLow: boolean;
  openedAt: string;
  finishedAt: string | null;
};

export type Cabinet = { jars: Jar[]; finished: Jar[]; suggestions: JarProduct[] };

export type RoyalOffer = {
  available: boolean;
  revealed: boolean;
  endsAt: string | null;
  product: CatalogProduct | null;
};

const send = <T,>(url: string, method: string, body?: object) =>
  customFetch<T>(url, { method, ...(body ? { body: JSON.stringify(body) } : {}) });

function useSignedIn() {
  const { accessToken, isSessionReady } = useAuth();
  return isSessionReady && Boolean(accessToken);
}

export function useHive() {
  return useQuery({
    queryKey: ['/api/hive'],
    queryFn: () => customFetch<Hive>('/api/hive'),
    enabled: useSignedIn(),
    staleTime: 10_000,
    retry: 1,
  });
}

const CABINET = ['/api/jars'];

export function useCabinet() {
  return useQuery({
    queryKey: CABINET,
    queryFn: () => customFetch<Cabinet>('/api/jars'),
    enabled: useSignedIn(),
    staleTime: 10_000,
    retry: 1,
  });
}

/** Every change answers with the whole cabinet, so the shelves are always up to date. */
export function useCabinetChange() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (
      change:
        | { add: string }
        | { id: string; spoonsPerDay: number }
        | { id: string; finished: boolean }
        | { remove: string },
    ) => {
      if ('add' in change) return send<Cabinet>('/api/jars', 'POST', { productId: change.add });
      if ('remove' in change) return send<Cabinet>(`/api/jars/${change.remove}`, 'DELETE');
      const { id, ...data } = change;
      return send<Cabinet>(`/api/jars/${id}`, 'PATCH', data);
    },
    onSuccess: (cabinet) => client.setQueryData(CABINET, cabinet),
  });
}

const ROYAL = ['/api/royal-offer'];

export function useRoyalOffer() {
  const { isSessionReady } = useAuth();
  return useQuery({
    queryKey: ROYAL,
    queryFn: () => customFetch<RoyalOffer>('/api/royal-offer'),
    enabled: isSessionReady,
    staleTime: 30_000,
    refetchInterval: 120_000,
    retry: 1,
  });
}

export function useRevealRoyalOffer() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => send<RoyalOffer>('/api/royal-offer/reveal', 'POST'),
    onSuccess: (offer) => {
      client.setQueryData(ROYAL, offer);
      // The revealed price now applies to the whole app: lists, product pages and the cart.
      void client.invalidateQueries({ predicate: ({ queryKey }) => /\/api\/(products|product-families|cart)/.test(String(queryKey[0])) });
    },
  });
}
