import type { OrderDetails } from '@workspace/api-client-react';
import { getApiOrigin } from '@/lib/apiOrigin';
import { appendDocument, type BusinessDocument } from '@/lib/business-document';

/** Tells the store about the transfer: its number, a picture of it, or both. Returns the updated order. */
export async function sendTransfer(orderId: string, reference: string, receipt: BusinessDocument | null, accessToken: string): Promise<OrderDetails> {
  const form = new FormData();
  form.append('reference', reference);
  if (receipt) await appendDocument(form, receipt);
  const response = await fetch(`${getApiOrigin()}/api/orders/${orderId}/payment`, {
    method: 'POST',
    headers: { Accept: 'application/json', Authorization: `Bearer ${accessToken}`, 'ngrok-skip-browser-warning': '1' },
    body: form,
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw { status: response.status, data: body };
  return body as OrderDetails;
}
