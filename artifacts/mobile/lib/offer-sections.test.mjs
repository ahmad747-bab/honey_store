import assert from 'node:assert/strict';
import test from 'node:test';
import { offerSections } from './offer-sections.ts';

const now = Date.parse('2026-12-26T00:00:00Z');
const make = (id, percent, hours, titleAr = null) => ({ id, offer: { percent, titleAr, titleEn: null, originalPrice: 100, endsAt: hours === null ? null : new Date(now + hours * 3600e3).toISOString() } });
const ids = (list) => list.map((p) => p.id);

test('offers with one title are the season, the rest are split by when they end', () => {
  const s = offerSections([make('a', 10, 100, 'عروض آخر السنة'), make('b', 15, 90, 'عروض آخر السنة'), make('late', 20, 30), make('soon', 5, 3), make('open', 8, null), make('over', 50, -1), { id: 'none', offer: null }], now);
  assert.deepEqual([ids(s.season), ids(s.ending), ids(s.ongoing)], [['b', 'a'], ['soon', 'late'], ['open']]);
});

test('without a title the biggest discount stands alone in front', () => {
  const s = offerSections([make('a', 10, null), make('b', 25, 200)], now);
  assert.deepEqual([ids(s.season), ids(s.ending), ids(s.ongoing)], [['b'], [], ['a']]);
  assert.deepEqual(offerSections([], now), { season: [], ending: [], ongoing: [] });
});
