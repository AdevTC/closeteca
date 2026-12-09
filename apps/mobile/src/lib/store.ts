import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  DEMO_PROFILE,
  createId,
  demoCloset,
  demoWearLogs,
  isWearable,
  transition,
  transitionMany,
  type Garment,
  type LaundryAction,
  type Outfit,
  type PlannedDay,
  type Profile,
  type WearLog,
} from '@vaultrobe/core';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { localToday } from './format';

export type ThemePreference = 'dark' | 'light' | 'system';
export type LanguagePreference = 'es' | 'en' | 'system';

export interface SentOffer {
  listingId: string;
  amount: number;
  date: string;
}

interface VaultState {
  garments: Garment[];
  wearLogs: WearLog[];
  savedOutfits: Outfit[];
  plan: PlannedDay[];
  profile: Profile;
  settings: { theme: ThemePreference; language: LanguagePreference };
  /** Bumped by "show another" on the Today screen. */
  todaySeed: number;
  following: string[];
  askedAbout: string[];
  offers: SentOffer[];

  addGarments: (items: Garment[]) => void;
  updateGarment: (id: string, patch: Partial<Garment>) => void;
  removeGarment: (id: string) => void;
  applyAction: (id: string, action: LaundryAction, opts?: { lentTo?: string }) => void;
  applyBulk: (ids: string[], action: LaundryAction) => number;
  logWear: (garmentIds: string[], date?: string) => void;
  saveOutfit: (garmentIds: string[], source: Outfit['source']) => string;
  removeOutfit: (id: string) => void;
  setPlan: (plan: PlannedDay[]) => void;
  setTheme: (theme: ThemePreference) => void;
  setLanguage: (language: LanguagePreference) => void;
  shuffleToday: () => void;
  toggleFollow: (friendId: string) => void;
  askWhere: (garmentId: string) => void;
  makeOffer: (offer: SentOffer) => void;
  resetDemo: () => void;
}

function demoState() {
  const today = localToday();
  const garments = demoCloset(today);
  return {
    garments,
    wearLogs: demoWearLogs(garments, today),
    savedOutfits: [] as Outfit[],
    plan: [] as PlannedDay[],
    profile: DEMO_PROFILE,
    todaySeed: 1,
    following: ['f_lucia', 'f_marcos', 'f_nora'],
    askedAbout: [] as string[],
    offers: [] as SentOffer[],
  };
}

export const useVault = create<VaultState>()(
  persist(
    (set, get) => ({
      ...demoState(),
      settings: { theme: 'dark', language: 'system' },

      addGarments: (items) => set((s) => ({ garments: [...items, ...s.garments] })),

      updateGarment: (id, patch) =>
        set((s) => ({
          garments: s.garments.map((g) => (g.id === id ? { ...g, ...patch, updatedAt: new Date().toISOString() } : g)),
        })),

      removeGarment: (id) =>
        set((s) => ({
          garments: s.garments.filter((g) => g.id !== id),
          savedOutfits: s.savedOutfits.filter((o) => !o.garmentIds.includes(id)),
          plan: s.plan.map((d) => ({ ...d, garmentIds: d.garmentIds.filter((x) => x !== id) })),
        })),

      applyAction: (id, action, opts) =>
        set((s) => ({ garments: s.garments.map((g) => (g.id === id ? transition(g, action, opts) : g)) })),

      applyBulk: (ids, action) => {
        const before = get().garments;
        const after = transitionMany(before, new Set(ids), action);
        set({ garments: after });
        return after.filter((g, i) => g !== before[i]).length;
      },

      logWear: (garmentIds, date = localToday()) =>
        set((s) => {
          // Re-logging the same day replaces that day's outfit instead of double counting.
          const previous = s.wearLogs.find((l) => l.date === date);
          const log: WearLog = { id: previous?.id ?? createId('log'), date, garmentIds };
          const ids = new Set(garmentIds);
          const prevIds = new Set(previous?.garmentIds ?? []);
          return {
            wearLogs: [...s.wearLogs.filter((l) => l.date !== date), log],
            garments: s.garments.map((g) => (ids.has(g.id) && !prevIds.has(g.id) && isWearable(g) ? transition(g, 'wear') : g)),
          };
        }),

      saveOutfit: (garmentIds, source) => {
        const existing = get().savedOutfits.find((o) => o.garmentIds.slice().sort().join() === garmentIds.slice().sort().join());
        if (existing) return existing.id;
        const outfit: Outfit = { id: createId('o'), garmentIds, createdAt: new Date().toISOString(), source };
        set((s) => ({ savedOutfits: [outfit, ...s.savedOutfits] }));
        return outfit.id;
      },

      removeOutfit: (id) => set((s) => ({ savedOutfits: s.savedOutfits.filter((o) => o.id !== id) })),
      setPlan: (plan) => set({ plan }),
      setTheme: (theme) => set((s) => ({ settings: { ...s.settings, theme } })),
      setLanguage: (language) => set((s) => ({ settings: { ...s.settings, language } })),
      shuffleToday: () => set((s) => ({ todaySeed: s.todaySeed + 1 })),
      toggleFollow: (friendId) =>
        set((s) => ({
          following: s.following.includes(friendId) ? s.following.filter((f) => f !== friendId) : [...s.following, friendId],
        })),
      askWhere: (garmentId) => set((s) => ({ askedAbout: [...new Set([...s.askedAbout, garmentId])] })),
      makeOffer: (offer) => set((s) => ({ offers: [...s.offers.filter((o) => o.listingId !== offer.listingId), offer] })),
      resetDemo: () => set({ ...demoState() }),
    }),
    {
      name: 'vaultrobe/v1',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
    },
  ),
);

export function useGarment(id: string | undefined): Garment | undefined {
  return useVault((s) => s.garments.find((g) => g.id === id));
}
