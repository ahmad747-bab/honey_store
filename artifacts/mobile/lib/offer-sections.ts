import type { CatalogProduct } from '@workspace/api-client-react';

const SOON_MS = 48 * 60 * 60 * 1000;

/**
 * The same sections as the store's offers page: the season (offers that share one title, or the
 * biggest discount when none has a title), those ending within two days, and the rest.
 */
export function offerSections(products: CatalogProduct[], now = Date.now()) {
  const end = (p: CatalogProduct) => (p.offer?.endsAt ? new Date(p.offer.endsAt).getTime() : Infinity);
  const offers = products
    .filter((p) => p.offer && end(p) > now)
    .sort((a, b) => b.offer!.percent - a.offer!.percent || (end(a) === end(b) ? 0 : end(a) - end(b)));
  const title = offers.find((p) => p.offer!.titleAr)?.offer!.titleAr ?? null;
  const season = title ? offers.filter((p) => p.offer!.titleAr === title) : offers.slice(0, 1);
  const rest = offers.filter((p) => !season.includes(p));
  return {
    season,
    ending: rest.filter((p) => end(p) <= now + SOON_MS).sort((a, b) => end(a) - end(b)),
    ongoing: rest.filter((p) => end(p) > now + SOON_MS),
  };
}
