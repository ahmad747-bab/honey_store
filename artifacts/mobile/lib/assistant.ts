import { customFetch } from '@workspace/api-client-react';

/** Cards and buttons the store assistant sends back (AppAssistant.php on the store server). */
export type AssistantPick = { who?: string; need?: string; budget?: string };

export type AssistantAction = { labelAr: string; labelEn: string } & (
  | { type: 'ask'; text: string; textEn: string; pick?: AssistantPick }
  | { type: 'screen'; screen: string; orderId?: string }
  | { type: 'link'; url: string }
  | { type: 'add_all' }
  | { type: 'clear_cart' }
  | { type: 'remove_from_cart'; productId: string }
  | { type: 'cancel_order'; orderId: string }
);

export type AssistantSize = {
  productId: string;
  slug: string;
  labelAr: string;
  labelEn: string;
  priceSyp: string;
  basePriceSyp: string;
  offerPercent: number | null;
};

export type AssistantProduct = {
  slug: string;
  nameAr: string;
  nameEn: string;
  image: string | null;
  productId: string;
  quantity: number;
  sizes: AssistantSize[];
};

export type AssistantBlock =
  | { type: 'products'; items: AssistantProduct[] }
  | {
      type: 'order';
      orderId: string;
      reference: string;
      cancelled: boolean;
      totalSyp: string;
      totalItems: number;
      statusAr: string;
      statusEn: string;
      itemsAr: string;
      itemsEn: string;
      steps: Array<{ labelAr: string; labelEn: string; done: boolean; current: boolean }>;
    }
  | {
      type: 'cart';
      totalSyp: string;
      lines: Array<{
        productId: string;
        nameAr: string;
        nameEn: string;
        sizeAr: string;
        sizeEn: string;
        quantity: number;
        lineTotalSyp: string;
      }>;
    }
  | {
      type: 'compare';
      items: Array<{
        slug: string;
        nameAr: string;
        nameEn: string;
        rows: Array<{ key: string; labelAr: string; labelEn: string; valueAr: string; valueEn: string }>;
      }>;
    }
  | { type: 'cart_set'; productId: string; quantity: number }
  | { type: 'actions'; items: AssistantAction[] };

export type AssistantMessage = {
  id: string;
  role: 'user' | 'bot';
  text: string;
  blocks?: AssistantBlock[];
  failed?: boolean;
};

export function askAssistant(body: {
  message: string;
  history: Array<{ role: 'user' | 'bot'; text: string }>;
  cart: Array<{ productId: string; quantity: number }>;
  pick?: AssistantPick;
  locale: 'ar' | 'en';
}): Promise<{ reply: string; blocks: AssistantBlock[] }> {
  const { locale, ...data } = body;
  return customFetch('/api/assistant/message', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Accept-Language': locale },
    body: JSON.stringify(data),
  });
}
