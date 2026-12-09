/**
 * Activity: what other people did that concerns you, for the activity screen and push. The
 * send-push Edge Function keeps a copy of the kinds, categories, copy and paths in
 * supabase/functions/_shared/activity.ts; backend-parity.test.ts keeps them equal.
 */

import { addDays } from './demo';
import type { DemoFriend } from './demo';
import type { PersonSummary } from './social';
import type { ISODate } from './types';

export type ActivityKind = 'follow_request' | 'follow_accepted' | 'new_follower' | 'comment' | 'like' | 'question' | 'answer';
export const ACTIVITY_KINDS: readonly ActivityKind[] = ['follow_request', 'follow_accepted', 'new_follower', 'comment', 'like', 'question', 'answer'];

/** What you can switch on or off for your phone. */
export type PushCategory = 'follows' | 'comments' | 'questions' | 'likes';
export const PUSH_CATEGORIES: readonly PushCategory[] = ['follows', 'comments', 'questions', 'likes'];
export type PushPrefs = Record<PushCategory, boolean>;
/** Same as the database default: likes stay in the app. */
export const DEFAULT_PUSH_PREFS: PushPrefs = { follows: true, comments: true, questions: true, likes: false };

export function pushCategory(kind: ActivityKind): PushCategory {
  switch (kind) {
    case 'follow_request':
    case 'follow_accepted':
    case 'new_follower':
      return 'follows';
    case 'comment':
      return 'comments';
    case 'like':
      return 'likes';
    case 'question':
    case 'answer':
      return 'questions';
  }
}

/** Unknown keys are dropped and missing ones take the default. */
export function parsePushPrefs(value: unknown): PushPrefs {
  const raw = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  const out = { ...DEFAULT_PUSH_PREFS };
  for (const c of PUSH_CATEGORIES) if (typeof raw[c] === 'boolean') out[c] = raw[c] as boolean;
  return out;
}

export interface ActivityTargets {
  actorId: string;
  wearLogId?: string;
  questionId?: string;
}

/** Where tapping the item (or its notification) takes you. */
export function activityPath(kind: ActivityKind, t: ActivityTargets): string {
  switch (kind) {
    case 'follow_request':
      return '/people?tab=requests';
    case 'follow_accepted':
    case 'new_follower':
      return `/friend/${t.actorId}`;
    case 'comment':
    case 'like':
      return t.wearLogId ? `/comments/${t.wearLogId}` : '/social';
    case 'question':
      return t.questionId ? `/answer/${t.questionId}` : '/questions';
    case 'answer':
      return '/questions';
  }
}

/** A row of public.activity as the app selects it. */
export interface ActivityRow {
  id: string;
  kind: ActivityKind;
  actor_id: string;
  wear_log_id: string | null;
  question_id: string | null;
  subject: string | null;
  preview: string | null;
  created_at: string;
  read_at: string | null;
}

export interface ActivityItem {
  id: string;
  kind: ActivityKind;
  actor: PersonSummary;
  createdAt: string;
  read: boolean;
  /** The garment, for questions and answers. */
  subject?: string;
  /** The comment, question or answer. */
  preview?: string;
  path: string;
}

/** Newest first; items whose person can't be shown (deleted, hidden) are left out. */
export function rowsToActivity(rows: ActivityRow[], people: Record<string, PersonSummary>): ActivityItem[] {
  const items: ActivityItem[] = [];
  for (const r of rows) {
    if (!ACTIVITY_KINDS.includes(r.kind)) continue;
    const actor = people[r.actor_id];
    if (!actor) continue;
    items.push({
      id: r.id,
      kind: r.kind,
      actor,
      createdAt: r.created_at,
      read: r.read_at !== null,
      subject: r.subject?.trim() || undefined,
      preview: r.preview?.trim() || undefined,
      path: activityPath(r.kind, { actorId: r.actor_id, wearLogId: r.wear_log_id ?? undefined, questionId: r.question_id ?? undefined }),
    });
  }
  return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export const unreadCount = (items: ActivityItem[]): number => items.filter((i) => !i.read).length;

export type RecencyGroup = 'today' | 'yesterday' | 'week' | 'earlier';

/** Sections for the list, by the local day each item happened on. */
export function groupByRecency(items: ActivityItem[], today: ISODate, dayOf: (iso: string) => ISODate): Array<{ group: RecencyGroup; items: ActivityItem[] }> {
  const yesterday = addDays(today, -1);
  const weekAgo = addDays(today, -6);
  const groups = new Map<RecencyGroup, ActivityItem[]>();
  for (const item of items) {
    const day = dayOf(item.createdAt);
    const group: RecencyGroup = day >= today ? 'today' : day === yesterday ? 'yesterday' : day >= weekAgo ? 'week' : 'earlier';
    const list = groups.get(group);
    if (list) list.push(item);
    else groups.set(group, [item]);
  }
  return (['today', 'yesterday', 'week', 'earlier'] as const).filter((g) => groups.has(g)).map((group) => ({ group, items: groups.get(group)! }));
}

/** What the sample friends "did" in demo mode, so the screen shows what to expect. Texts come translated. */
export function demoActivity(friends: DemoFriend[], now: Date, text: { comment: string; answer: (store: string) => string }): ActivityItem[] {
  const at = (minutesAgo: number) => new Date(now.getTime() - minutesAgo * 60_000).toISOString();
  const person = (f: DemoFriend): PersonSummary => ({ id: f.id, handle: f.handle, name: f.name, avatarHue: f.avatarHue });
  const [a, b, c] = friends;
  const out: ActivityItem[] = [];
  const add = (f: DemoFriend | undefined, kind: ActivityKind, minutesAgo: number, read: boolean, extra: Partial<ActivityItem> = {}) => {
    if (!f) return;
    out.push({ id: `demo_${kind}_${f.id}`, kind, actor: person(f), createdAt: at(minutesAgo), read, path: activityPath(kind, { actorId: f.id }), ...extra });
  };
  const garment = a?.closet.find((g) => g.brand);
  add(b, 'like', 18, false);
  add(c, 'comment', 42, false, { preview: text.comment });
  if (garment) add(a, 'answer', 60 * 5, true, { subject: garment.name, preview: text.answer(garment.brand!) });
  add(c, 'new_follower', 60 * 30, true);
  add(b, 'follow_accepted', 60 * 50, true);
  return out.sort((x, y) => y.createdAt.localeCompare(x.createdAt));
}
