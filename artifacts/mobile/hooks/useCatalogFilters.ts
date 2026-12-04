import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  FilterAvailability,
  FilterDraft,
  FilterSortBy,
} from '@/components/CatalogFiltersView';

const maximumPrice = 9_999_999_999.99;

export type AppliedCatalogFilters = FilterDraft;

function createDefaultFilters(category: string | null): FilterDraft {
  return {
    category,
    availability: 'available',
    minPrice: '',
    maxPrice: '',
    weight: null,
    weightUnit: null,
    sortBy: 'newest',
  };
}

function normalizeNumericText(value: string): string {
  const arabicIndicDigits = '٠١٢٣٤٥٦٧٨٩';
  const easternArabicDigits = '۰۱۲۳۴۵۶۷۸۹';
  return value
    .replace(/[٠-٩]/g, (digit) => String(arabicIndicDigits.indexOf(digit)))
    .replace(/[۰-۹]/g, (digit) => String(easternArabicDigits.indexOf(digit)))
    .replace(/[٫,]/g, '.')
    .trim();
}

function parsePrice(value: string): number | undefined | null {
  if (value.trim() === '') return undefined;
  const normalized = normalizeNumericText(value);
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) return null;
  const price = Number(normalized);
  if (!Number.isFinite(price) || price < 0 || price > maximumPrice) return null;
  return price;
}

export function useCatalogFilters({
  query,
  initialCategory = null,
  initiallyOpen = false,
  locale,
}: {
  query: string;
  initialCategory?: string | null;
  initiallyOpen?: boolean;
  locale: 'ar' | 'en';
}) {
  const [applied, setApplied] = useState<AppliedCatalogFilters>(() =>
    createDefaultFilters(initialCategory),
  );
  const [draft, setDraft] = useState<FilterDraft>(() =>
    createDefaultFilters(initialCategory),
  );
  const [isOpen, setIsOpen] = useState(initiallyOpen);
  const [validationError, setValidationError] = useState<string | null>(null);
  const initialCategoryRef = useRef(initialCategory);
  const hasSearchQuery = query.trim().length >= 2;

  useEffect(() => {
    if (initialCategoryRef.current === initialCategory) return;
    const previousCategory = initialCategoryRef.current;
    initialCategoryRef.current = initialCategory;
    setApplied((current) =>
      current.category === previousCategory
        ? { ...current, category: initialCategory }
        : current,
    );
    setDraft((current) =>
      current.category === previousCategory
        ? { ...current, category: initialCategory }
        : current,
    );
  }, [initialCategory]);

  useEffect(() => {
    if (hasSearchQuery) return;
    setApplied((current) =>
      current.sortBy === 'relevance'
        ? { ...current, sortBy: 'newest' }
        : current,
    );
    setDraft((current) =>
      current.sortBy === 'relevance'
        ? { ...current, sortBy: 'newest' }
        : current,
    );
  }, [hasSearchQuery]);

  const defaultDraft = useCallback(
    () => createDefaultFilters(initialCategory),
    [initialCategory],
  );

  const open = useCallback(() => {
    setDraft(applied);
    setValidationError(null);
    setIsOpen(true);
  }, [applied]);

  const close = useCallback(() => {
    setDraft(applied);
    setValidationError(null);
    setIsOpen(false);
  }, [applied]);

  const changeDraft = useCallback((partial: Partial<FilterDraft>) => {
    setDraft((current) => ({ ...current, ...partial }));
    setValidationError(null);
  }, []);

  const updateApplied = useCallback((partial: Partial<FilterDraft>) => {
    setApplied((current) => ({ ...current, ...partial }));
    setDraft((current) => ({ ...current, ...partial }));
    setValidationError(null);
  }, []);

  const resetDraft = useCallback(() => {
    setDraft(defaultDraft());
    setValidationError(null);
  }, [defaultDraft]);

  const apply = useCallback(() => {
    const minPrice = parsePrice(draft.minPrice);
    const maxPrice = parsePrice(draft.maxPrice);
    if (minPrice === null || maxPrice === null) {
      setValidationError(
        locale === 'ar'
          ? 'أدخل سعراً صالحاً من صفر إلى 9,999,999,999.99 وبحد أقصى منزلتين عشريتين.'
          : 'Enter a valid price from 0 to 9,999,999,999.99 with up to two decimal places.',
      );
      return false;
    }
    if (
      minPrice !== undefined &&
      maxPrice !== undefined &&
      minPrice > maxPrice
    ) {
      setValidationError(
        locale === 'ar'
          ? 'يجب ألا يتجاوز الحد الأدنى الحد الأعلى.'
          : 'The minimum price cannot exceed the maximum.',
      );
      return false;
    }
    const next: FilterDraft = {
      ...draft,
      minPrice: minPrice === undefined ? '' : String(minPrice),
      maxPrice: maxPrice === undefined ? '' : String(maxPrice),
      sortBy:
        draft.sortBy === 'relevance' && !hasSearchQuery
          ? 'newest'
          : draft.sortBy,
    };
    setApplied(next);
    setDraft(next);
    setValidationError(null);
    setIsOpen(false);
    return true;
  }, [draft, hasSearchQuery, locale]);

  const appliedParams = useMemo(() => {
    const minPrice = parsePrice(applied.minPrice);
    const maxPrice = parsePrice(applied.maxPrice);
    const sortBy: FilterSortBy =
      applied.sortBy === 'relevance' && !hasSearchQuery
        ? 'newest'
        : applied.sortBy;
    return {
      category: applied.category ?? undefined,
      availability: applied.availability as FilterAvailability,
      minPrice: typeof minPrice === 'number' ? minPrice : undefined,
      maxPrice: typeof maxPrice === 'number' ? maxPrice : undefined,
      weight: applied.weight ?? undefined,
      weightUnit: applied.weightUnit ?? undefined,
      sortBy,
    };
  }, [applied, hasSearchQuery]);

  const selectedFilterCount = useMemo(
    () =>
      Number(Boolean(draft.category)) +
      Number(draft.minPrice.trim().length > 0 || draft.maxPrice.trim().length > 0) +
      Number(draft.weight !== null && draft.weightUnit !== null) +
      Number(draft.availability !== 'available') +
      Number(draft.sortBy !== 'newest'),
    [draft],
  );

  return {
    applied,
    appliedParams,
    changeDraft,
    close,
    draft,
    isOpen,
    open,
    apply,
    resetDraft,
    selectedFilterCount,
    setIsOpen,
    updateApplied,
    validationError,
  };
}
