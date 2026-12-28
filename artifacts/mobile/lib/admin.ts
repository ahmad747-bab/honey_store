import { customFetch, useGetCurrentUser } from '@workspace/api-client-react';
import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/providers/AuthProvider';

/**
 * The shop owner's daily tasks. The full dashboard is on the website; both use the same server code.
 * Texts come from the server ready to show, in Arabic.
 */
export type Section = 'orders' | 'products' | 'business' | 'offers' | 'messages';

export type AdminHome = {
  date: string;
  today: { sales: number; orders: number; diff: number | null };
  stages: Array<{ status: string; label: string; count: number }>;
  week: Array<{ label: string; value: number; part: number }>;
  desk: Array<{ key: string; count: number; label: string; status: string | null }>;
  counts: Record<Section, number>;
  newest: number;
};

export type Payment = 'cash' | 'waiting' | 'paid' | 'refunded' | 'failed';

export type OrderRow = {
  id: number;
  name: string;
  type: string | null;
  city: string;
  when: string;
  pieces: number;
  total: number;
  status: string;
  label: string;
  late: boolean;
  payment: Payment;
  /** The customer says the Sham Cash transfer was made; the store has not confirmed it. */
  sent: boolean;
  /** A cancelled order: `owed` = its money must go back, `check` = the customer says they paid, nobody checked yet. */
  refund?: 'owed' | 'check' | null;
  courier: string | null;
  arrived: boolean;
  /** The courier could not deliver it; the store decides what is next. */
  failed: { reason: string; note: string | null; time: string } | null;
};

export type OrderFile = OrderRow & {
  next: string | null;
  open: boolean;
  steps: Array<{ label: string; done: boolean; time: string | null }>;
  phone: string;
  whatsapp: string | null;
  nth: number;
  address: string;
  details: string | null;
  map: string | null;
  notes: string | null;
  method: string;
  transfer: { state: string; number: string | null; when: string | null; receipt: { url: string; image: boolean } | null } | null;
  courierId: number | null;
  discount: number;
  /** Part of the total. Null: an order without a fixed fee. */
  deliveryFee: number | null;
  lines: Array<{ name: string; size: string; qty: number; sum: number; image: string | null }>;
  events: Array<{ label: string; by: string; reason: string | null; time: string }>;
  couriers: Array<{ id: number; name: string; open: number }>;
  reasons: string[];
};

export type Waiting = { ready: OrderRow[]; aside: OrderRow[]; total: number };

export type ProductRow = {
  id: number;
  name: string;
  category: string;
  image: string | null;
  active: boolean;
  count: number;
  from: number;
  to: number;
  stock: number;
  out: number;
  low: number;
};

export type ProductSize = {
  id: number;
  label: string;
  price: number;
  stock: number;
  active: boolean;
  cost: number | null;
  estimated: boolean;
  state: string;
};

export type ProductFile = ProductRow & {
  offers: string[];
  sold: { count: number; sales: number; profit: number };
  sizes: ProductSize[];
};

export type BusinessState = 'pending' | 'info' | 'approved' | 'rejected';

export type BusinessRow = {
  id: number;
  business: string;
  person: string;
  phone: string;
  type: string;
  number: string | null;
  state: BusinessState;
  stateText: string;
  when: string;
};

export type Decision = 'approve' | 'ask' | 'reject' | 'withdraw';

export type BusinessFile = BusinessRow & {
  seen: string;
  can: Decision[];
  label: string;
  activity: string | null;
  note: string | null;
  license: { url: string; mime: string; image: boolean; name: string } | null;
  email: string;
  verified: boolean;
  whatsapp: string | null;
  address: string;
  extra: string | null;
  source: string;
  joined: string;
  orders: { count: number; cancelled: number; total: number; last: string | null };
  effect: { percent: number; sample: { name: string; from: number; to: number } | null };
  checks: Array<{ level: 'ok' | 'warn' | 'bad'; text: string }>;
  history: Array<{ text: string; note: string | null; at: string }>;
  reasons: string[];
};

export type OfferRow = {
  id: number;
  name: string;
  image: string | null;
  size: string;
  kind: 'royal' | 'season' | 'timed' | 'permanent';
  label: string;
  title: string | null;
  discount: string;
  state: 'running' | 'coming' | 'done';
  time: string;
  last: boolean;
  result: { count: number; sales: number; profit: number };
};

export type OfferFile = OfferRow & {
  sizes: Array<{ name: string; size: string; base: number; price: number; cost: number; estimated: boolean; before: number; after: number; stock: number }>;
  from: string;
  to: string | null;
  mates: number;
  canRestart: boolean;
};

export type MessageRow = { id: number; name: string; subject: string; type: string; state: 'new' | 'done'; when: string; ref: string };

export type MessageFile = MessageRow & {
  text: string;
  email: string;
  phone: string;
  whatsapp: string | null;
  mail: string;
  order: number | null;
  hasApp: boolean;
  reply: string | null;
  replied: string | null;
};

type Page<T> = { items: T[]; more: boolean; counts: Record<string, number> };

const ADMIN = '/api/admin';

/** Who is looking: the screens open only for an active admin (the server checks again on every call). */
export function useAdminAccess(): 'loading' | 'signed-out' | 'not-admin' | 'admin' | 'offline' {
  const { accessToken, isSessionReady } = useAuth();
  const user = useGetCurrentUser({ query: { enabled: isSessionReady && Boolean(accessToken), retry: 1 } });
  if (!isSessionReady) return 'loading';
  if (!accessToken || (user.error as { status?: number } | null)?.status === 401) return 'signed-out';
  if (user.data) return user.data.user.accountType === 'admin' ? 'admin' : 'not-admin';
  return user.isError ? 'offline' : 'loading';
}

/** One answer that keeps itself fresh while the screen is open. */
export function useAdmin<T>(path: string, every = 8000, enabled = true) {
  return useQuery({
    queryKey: [ADMIN, path],
    queryFn: () => customFetch<T>(`${ADMIN}/${path}`),
    enabled,
    refetchInterval: every,
    retry: 1,
  });
}

export function useAdminList<T>(section: Section, status: string, search: string, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: [ADMIN, section, 'list', status, search],
    queryFn: ({ pageParam }) =>
      customFetch<Page<T>>(`${ADMIN}/${section}?status=${status}&q=${encodeURIComponent(search)}&page=${pageParam}`),
    initialPageParam: 1,
    getNextPageParam: (last, pages) => (last.more ? pages.length + 1 : undefined),
    placeholderData: keepPreviousData,
    enabled,
    refetchInterval: 10_000,
    retry: 1,
  });
}

/** Any action: the answer is a sentence to show, and everything open refreshes, the shop's pages too. */
export function useAdminAction() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ path, body }: { path: string; body?: object }) =>
      customFetch<{ done: string }>(`${ADMIN}/${path}`, { method: 'POST', body: JSON.stringify(body ?? {}) }),
    // Also after a refusal: it usually means someone changed the same thing a moment ago.
    onSettled: () => client.invalidateQueries(),
  });
}

export function adminError(error: unknown): string {
  const { status, data } = (error ?? {}) as { status?: number; data?: { message?: unknown } | null };
  if (status === 401 || status === 403) return 'هالقسم لحساب الأدمن. سجّل دخولك من جديد.';
  if (status && status < 500 && typeof data?.message === 'string' && data.message) return data.message;
  return status ? 'صار خطأ من عنا. جرّب مرة تانية.' : 'ما في اتصال. تأكد من الإنترنت وجرّب مرة تانية.';
}

export const money = (value: number) => Math.round(value).toLocaleString('en-US');

/** Arabic counting: طلب، طلبين، 3 طلبات، 11 طلب */
export function count(n: number, one: string, two: string, few: string): string {
  if (n === 1) return `${one} ${one.endsWith('ة') ? 'واحدة' : 'واحد'}`;
  if (n === 2) return two;
  return `${n} ${n % 100 >= 3 && n % 100 <= 10 ? few : one}`;
}
