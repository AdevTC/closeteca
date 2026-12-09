import { groupQueue, queueSummary, type ModerationCase, type ModerationDecision, type QueueRow } from '@closeteca/core';
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { create } from 'zustand';

import { accountId, useCloset } from './store';
import { supabase } from './supabase';
import { check } from './sync';

// The moderators' panel. Only accounts listed in public.moderators see it; the database checks
// that on every call, so this store only decides what to show.

type Status = 'idle' | 'loading' | 'ready' | 'error' | 'forbidden';

export interface SuspendedAccount {
  id: string;
  handle: string;
  name: string;
  avatarHue: number;
  suspendedAt: string;
  reason?: string;
}

interface SuspendedRow {
  id: string;
  handle: string;
  name: string;
  avatar_hue: number;
  suspended_at: string;
  suspension_reason: string | null;
}

interface ModerationState {
  userId: string | null;
  isModerator: boolean;
  status: Status;
  cases: ModerationCase[];
  suspended: SuspendedAccount[];
  /** Signed URLs of reported garments' photos, by storage path. */
  images: Record<string, string>;
  loadedAt: number;
}

const blank = (userId: string | null): ModerationState => ({ userId, isModerator: false, status: 'idle', cases: [], suspended: [], images: {}, loadedAt: 0 });

export const useModeration = create<ModerationState>(() => blank(null));

const STALE_MS = 30_000;
const IMAGE_TTL = 60 * 60;

function signedIn(): string | null {
  const id = accountId();
  if (!supabase || !id) return null;
  if (useModeration.getState().userId !== id) useModeration.setState(blank(id));
  return id;
}

/** Asks the database once per account whether this person moderates. */
export async function checkModerator(): Promise<boolean> {
  const id = signedIn();
  if (!id) return false;
  const yes = check(await supabase!.rpc('is_moderator')) === true;
  if (useModeration.getState().userId === id) useModeration.setState({ isModerator: yes });
  return yes;
}

export async function loadModeration(): Promise<void> {
  const id = signedIn();
  if (!id) return;
  useModeration.setState((s) => ({ status: s.loadedAt ? s.status : 'loading' }));
  try {
    const [queue, suspended] = await Promise.all([supabase!.rpc('moderation_queue'), supabase!.rpc('suspended_profiles')]);
    const cases = groupQueue(check(queue) as QueueRow[]);
    const rows = check(suspended) as SuspendedRow[];
    const paths = cases.map((c) => c.garmentImage).filter((p): p is string => !!p && !useModeration.getState().images[p]);
    const images: Record<string, string> = {};
    if (paths.length) {
      const signed = check(await supabase!.storage.from('garments').createSignedUrls(paths, IMAGE_TTL)) as { path: string | null; signedUrl: string | null }[];
      for (const s of signed) if (s.path && s.signedUrl) images[s.path] = s.signedUrl;
    }
    if (useModeration.getState().userId !== id) return;
    useModeration.setState((s) => ({
      isModerator: true,
      status: 'ready',
      cases,
      suspended: rows.map((r) => ({ id: r.id, handle: r.handle, name: r.name || r.handle, avatarHue: r.avatar_hue, suspendedAt: r.suspended_at, reason: r.suspension_reason ?? undefined })),
      images: { ...s.images, ...images },
      loadedAt: Date.now(),
    }));
  } catch (e) {
    const forbidden = (e as { code?: string }).code === '42501';
    if (useModeration.getState().userId === id) useModeration.setState(forbidden ? { status: 'forbidden', isModerator: false } : { status: 'error' });
    throw e;
  }
}

/** Refreshes on focus when the data is old or belongs to another account. */
export function useModerationLoader(enabled = true) {
  const account = useCloset((s) => s.account?.userId ?? null);
  useFocusEffect(
    useCallback(() => {
      if (!enabled || !account) return;
      const s = useModeration.getState();
      if (s.userId !== account || Date.now() - s.loadedAt > STALE_MS) void loadModeration().catch(() => {});
    }, [enabled, account]),
  );
}

/** True only for the signed-in moderator; checked once per account. */
export function useIsModerator(): boolean {
  const account = useCloset((s) => s.account?.userId ?? null);
  const state = useModeration((s) => (s.userId === account ? s.isModerator : false));
  useFocusEffect(
    useCallback(() => {
      if (!account || useModeration.getState().userId === account) return;
      void checkModerator().catch(() => {});
    }, [account]),
  );
  return state;
}

export function useQueueSummary(): { open: number; overdue: number } {
  const cases = useModeration((s) => s.cases);
  return queueSummary(cases, new Date());
}

export function findCase(reportId: string | undefined): ModerationCase | undefined {
  if (!reportId) return undefined;
  return useModeration.getState().cases.find((c) => c.reports.some((r) => r.id === reportId));
}

/** Decides a case; the database closes every open report about the same thing. */
export async function decide(c: ModerationCase, decision: ModerationDecision, note: string): Promise<void> {
  if (!signedIn()) throw new Error('not signed in');
  const first = c.reports[0]!;
  check(await supabase!.rpc('resolve_report', { p_report: first.id, p_action: decision, p_note: note.trim() || null }));
  useModeration.setState((s) => ({
    cases: s.cases.filter((x) => x.key !== c.key && !(decision === 'user_suspended' && x.person && x.person.id === c.person?.id)),
  }));
  void loadModeration().catch(() => {});
}

export async function liftSuspension(profileId: string, note?: string): Promise<void> {
  if (!signedIn()) throw new Error('not signed in');
  check(await supabase!.rpc('lift_suspension', { p_profile: profileId, p_note: note?.trim() || null }));
  useModeration.setState((s) => ({ suspended: s.suspended.filter((p) => p.id !== profileId) }));
}
