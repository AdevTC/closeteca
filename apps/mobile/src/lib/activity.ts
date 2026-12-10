import { demoActivity, rowsToActivity, unreadCount, type ActivityItem, type ActivityRow, type PersonSummary } from '@closeteca/core';
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { create } from 'zustand';

import { useI18n } from './i18n';
import { setAppBadge } from './badge';
import { socialData, type SocialMode } from './social';
import { accountId, useCloset } from './store';
import { supabase } from './supabase';
import { check } from './sync';

// What other people did that concerns you. Signed in: public.activity (written by database
// triggers). Demo: a few sample items from the demo friends.

type Status = 'idle' | 'loading' | 'ready' | 'error';

interface ActivityState {
  userId: string | null;
  status: Status;
  items: ActivityItem[];
  loadedAt: number;
  /** Demo mode: the sample items count as read once seen. */
  demoSeen: boolean;
}

const blank = (userId: string | null): ActivityState => ({ userId, status: 'idle', items: [], loadedAt: 0, demoSeen: false });
export const useActivity = create<ActivityState>(() => blank(null));

const STALE_MS = 20_000;
const LIMIT = 100;
const COLUMNS = 'id, kind, actor_id, wear_log_id, question_id, subject, preview, created_at, read_at';

export async function refreshActivity(): Promise<void> {
  const id = accountId();
  if (!supabase || !id) return;
  if (useActivity.getState().userId !== id) useActivity.setState(blank(id));
  useActivity.setState((s) => ({ status: s.loadedAt ? s.status : 'loading' }));
  try {
    const rows = check(await supabase.from('activity').select(COLUMNS).order('created_at', { ascending: false }).limit(LIMIT)) as ActivityRow[];
    const ids = [...new Set(rows.map((r) => r.actor_id))];
    // Profiles RLS hides blocked and suspended people: their items drop out.
    const profiles = ids.length
      ? (check(await supabase.from('profiles').select('id, handle, name, avatar_hue').in('id', ids)) as { id: string; handle: string; name: string; avatar_hue: number }[])
      : [];
    const people: Record<string, PersonSummary> = {};
    for (const p of profiles) people[p.id] = { id: p.id, handle: p.handle, name: p.name || p.handle, avatarHue: p.avatar_hue };
    const items = rowsToActivity(rows, people);
    if (useActivity.getState().userId !== id) return;
    useActivity.setState({ status: 'ready', items, loadedAt: Date.now() });
    void setAppBadge(unreadCount(items));
  } catch (e) {
    if (useActivity.getState().userId === id) useActivity.setState({ status: 'error' });
    throw e;
  }
}

/** Marks everything as seen, here and on the server. */
export async function markActivityRead(mode: SocialMode): Promise<void> {
  if (mode === 'demo') {
    useActivity.setState({ demoSeen: true });
    return;
  }
  const s = useActivity.getState();
  if (!supabase || !s.items.some((i) => !i.read)) return;
  useActivity.setState({ items: s.items.map((i) => (i.read ? i : { ...i, read: true })) });
  void setAppBadge(0);
  check(await supabase.rpc('mark_activity_read'));
}

export function useActivityLoader(mode: SocialMode) {
  const account = useCloset((s) => s.account?.userId ?? null);
  useFocusEffect(
    useCallback(() => {
      if (mode !== 'live' || !account) return;
      const s = useActivity.getState();
      if (s.userId !== account || Date.now() - s.loadedAt > STALE_MS) void refreshActivity().catch(() => {});
    }, [mode, account]),
  );
}

export interface ActivityView {
  status: Status;
  items: ActivityItem[];
  unread: number;
}

export function useActivityView(mode: SocialMode): ActivityView {
  const account = useCloset((s) => s.account?.userId ?? null);
  const live = useActivity();
  const { t, locale } = useI18n();
  if (mode === 'demo') {
    const items = demoActivity(socialData(locale).friends, new Date(), {
      comment: t('activity.demoComment'),
      answer: (store) => t('activity.demoAnswer', { store }),
    }).map((i) => (live.demoSeen ? { ...i, read: true } : i));
    return { status: 'ready', items, unread: unreadCount(items) };
  }
  if (live.userId !== account) return { status: 'loading', items: [], unread: 0 };
  return { status: live.status, items: live.items, unread: unreadCount(live.items) };
}
