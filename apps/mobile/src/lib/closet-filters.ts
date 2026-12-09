import type { GarmentFilter, GarmentStatus, SortKey } from '@vaultrobe/core';
import { create } from 'zustand';

export type ClosetSegment = 'all' | 'available' | 'laundry' | 'out';

export const SEGMENT_STATUSES: Record<ClosetSegment, GarmentStatus[] | undefined> = {
  all: undefined,
  available: ['available', 'worn'],
  laundry: ['basket', 'washing', 'ironing'],
  out: ['lent', 'tailor', 'stored'],
};

interface ClosetFilterState {
  filter: GarmentFilter;
  sort: SortKey;
  segment: ClosetSegment;
  setFilter: (patch: Partial<GarmentFilter>) => void;
  toggle: <K extends 'categories' | 'colors' | 'sizes' | 'statuses' | 'seasons' | 'brands' | 'slots'>(key: K, value: NonNullable<GarmentFilter[K]>[number]) => void;
  setSort: (sort: SortKey) => void;
  setSegment: (segment: ClosetSegment) => void;
  reset: () => void;
}

/** Shared between the closet grid and the filter sheet. Not persisted on purpose. */
export const useClosetFilters = create<ClosetFilterState>((set) => ({
  filter: {},
  sort: 'recent',
  segment: 'all',
  setFilter: (patch) => set((s) => ({ filter: { ...s.filter, ...patch } })),
  toggle: (key, value) =>
    set((s) => {
      const current = (s.filter[key] ?? []) as unknown[];
      const next = current.includes(value) ? current.filter((v) => v !== value) : [...current, value];
      return { filter: { ...s.filter, [key]: next.length ? next : undefined } };
    }),
  setSort: (sort) => set({ sort }),
  setSegment: (segment) => set({ segment }),
  reset: () => set((s) => ({ filter: { query: s.filter.query } })),
}));
