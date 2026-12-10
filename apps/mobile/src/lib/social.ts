import {
  addDays,
  answerRequest,
  applyFollow,
  buildFeed,
  buildGraph,
  cleanText,
  demoFeed,
  demoFriends,
  demoListings,
  demoPeople,
  followResult,
  isUuid,
  normalizeQuery,
  rowToPerson,
  rowToQuestion,
  sharedRowToGarment,
  toggleLike,
  ANSWER_MAX,
  QUESTION_MAX,
  type DemoFriend,
  type DemoListing,
  type Locale,
  type FeedComment,
  type FeedPost,
  type FollowEdgeRow,
  type FollowState,
  type Garment,
  type PersonSummary,
  type ProfileCardRow,
  type QuestionRow,
  type ReportReason,
  type SharedGarmentRow,
  type SocialGraph,
  type SocialPerson,
  type WhereFromQuestion,
} from '@closeteca/core';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { create } from 'zustand';

import { localToday } from './format';
import { currentLocale, useI18n } from './i18n';
import { accountId, useSampleMode, useCloset } from './store';
import { supabase } from './supabase';
import { check, chunks, isNetworkError } from './sync';

// ---------------------------------------------------------------------------------------------
// Demo: the sample friends, for the demo build and for guests
// ---------------------------------------------------------------------------------------------

let memo: { day: string; locale: Locale; friends: DemoFriend[]; listings: DemoListing[] } | null = null;

/**
 * The sample friends of today, their closets named in the app's language. Screens pass the locale
 * from `useI18n`, so a change of language redraws them.
 */
export function socialData(locale: Locale = currentLocale()) {
  const day = localToday();
  if (!memo || memo.day !== day || memo.locale !== locale) {
    const friends = demoFriends(day, locale);
    memo = { day, locale, friends, listings: demoListings(friends) };
  }
  return memo;
}

export function findFriend(id: string | undefined): DemoFriend | undefined {
  return socialData().friends.find((f) => f.id === id);
}

export function findListing(id: string | undefined): DemoListing | undefined {
  return socialData().listings.find((l) => l.id === id);
}

// ---------------------------------------------------------------------------------------------
// Live state (signed in). Not persisted: it's other people's data, fetched when the tab is used.
// ---------------------------------------------------------------------------------------------

export type SocialMode = 'demo' | 'live';

/** Signed in → real people from Supabase; demo build or guest → the sample friends. */
export function useSocialMode(): SocialMode {
  const sample = useSampleMode();
  const signedIn = useCloset((s) => s.account !== null);
  return !sample && signedIn && supabase ? 'live' : 'demo';
}

type LoadStatus = 'idle' | 'loading' | 'ready' | 'offline' | 'error';

/** A garment someone else owns, as I'm allowed to see it. */
export interface SharedGarment {
  garment: Garment;
  ownerId: string;
}

interface SocialState {
  userId: string | null;
  status: LoadStatus;
  graph: SocialGraph;
  /** Friends' outfits, newest first. */
  feed: FeedPost[];
  /** My own outfit posts (today and yesterday), with the likes and comments they got. */
  mine: FeedPost[];
  questions: WhereFromQuestion[];
  /** Other people's garments seen in the feed, on profiles or in questions. */
  shared: Record<string, SharedGarment>;
  people: Record<string, PersonSummary & { isPrivate?: boolean }>;
  /** My latest follow state with each person, as changed here (wins over older page loads). */
  relations: Record<string, FollowState>;
  loadedAt: number;
  /** Demo-only interactions, kept for the session. */
  demoLiked: string[];
  demoComments: Record<string, FeedComment[]>;
}

const EMPTY_GRAPH: SocialGraph = { following: [], requested: [], followers: [], requests: [] };

const blank = (userId: string | null): SocialState => ({
  userId,
  status: 'idle',
  graph: EMPTY_GRAPH,
  feed: [],
  mine: [],
  questions: [],
  shared: {},
  people: {},
  relations: {},
  loadedAt: 0,
  demoLiked: [],
  demoComments: {},
});

export const useSocial = create<SocialState>(() => blank(null));

const IMAGE_TTL = 60 * 60 * 24; // seconds: friends' images live in memory only
const PROFILE_CARD = 'id, handle, name, avatar_hue, is_private';

function me(): string {
  const id = accountId();
  if (!supabase || !id) throw new Error('not signed in');
  if (useSocial.getState().userId !== id) useSocial.setState(blank(id));
  return id;
}

function myCard(): PersonSummary {
  const { profile } = useCloset.getState();
  return { id: accountId() ?? 'me', handle: profile.handle, name: profile.name || profile.handle, avatarHue: profile.avatarHue };
}

async function fetchProfiles(ids: string[]): Promise<ProfileCardRow[]> {
  const rows: ProfileCardRow[] = [];
  for (const batch of chunks([...new Set(ids)].filter(isUuid))) {
    rows.push(...(check(await supabase!.from('profiles').select(PROFILE_CARD).in('id', batch)) as ProfileCardRow[]));
  }
  return rows;
}

/** Signed URLs for other people's cut-outs (the storage policy checks I can see the garment). */
async function signShared(rows: SharedGarmentRow[]): Promise<SharedGarment[]> {
  const paths = [...new Set(rows.map((r) => r.image_path).filter((p): p is string => !!p))];
  const urls = new Map<string, string>();
  for (const batch of chunks(paths)) {
    const signed = check(await supabase!.storage.from('garments').createSignedUrls(batch, IMAGE_TTL)) as { path: string | null; signedUrl: string | null }[];
    for (const s of signed) if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl);
  }
  return rows.map((r) => ({ garment: sharedRowToGarment(r, r.image_path ? urls.get(r.image_path) : undefined), ownerId: r.owner_id }));
}

async function fetchShared(args: { owner?: string; ids?: string[] }): Promise<SharedGarment[]> {
  if (args.ids) {
    const out: SharedGarment[] = [];
    for (const batch of chunks([...new Set(args.ids)].filter(isUuid))) {
      out.push(...(await signShared(check(await supabase!.rpc('shared_garments', { p_ids: batch })) as SharedGarmentRow[])));
    }
    return out;
  }
  return signShared(check(await supabase!.rpc('shared_garments', { p_owner: args.owner })) as SharedGarmentRow[]);
}

const remember = (list: SharedGarment[]) => Object.fromEntries(list.map((s) => [s.garment.id, s]));

let inflight: Promise<void> | null = null;

/** Loads follows, the feed and questions. Concurrent calls share one load. */
export function refreshSocial(): Promise<void> {
  if (!inflight) inflight = load().finally(() => (inflight = null));
  return inflight;
}

async function load(): Promise<void> {
  if (!supabase || !accountId()) return;
  const userId = me();
  const db = supabase;
  if (!useSocial.getState().loadedAt) useSocial.setState({ status: 'loading' });
  try {
    const [edges, questionRows] = await Promise.all([
      db.from('follows').select('follower_id, followee_id, status, created_at').or(`follower_id.eq.${userId},followee_id.eq.${userId}`).then((r) => check(r) as FollowEdgeRow[]),
      db.from('where_from_questions').select('*').or(`asker_id.eq.${userId},owner_id.eq.${userId}`).order('created_at', { ascending: false }).limit(200).then((r) => check(r) as QuestionRow[]),
    ]);
    const questions = questionRows.map(rowToQuestion);
    const others = [...edges.map((e) => (e.follower_id === userId ? e.followee_id : e.follower_id)), ...questions.map((q) => (q.askerId === userId ? q.ownerId : q.askerId))];
    const profiles = await fetchProfiles(others);
    const graph = buildGraph(userId, edges, profiles);

    const today = localToday();
    const since = addDays(today, -1);
    const following = graph.following.map((p) => p.id);
    const friendLogs = following.length
      ? (check(await db.from('wear_logs').select('id, owner_id, worn_on, garment_ids, updated_at').in('owner_id', following).gte('worn_on', since).is('deleted_at', null)) as Array<{ id: string; owner_id: string; worn_on: string; garment_ids: string[]; updated_at: string }>)
      : [];
    const closet = useCloset.getState();
    const myLogs = closet.wearLogs.filter((l) => l.date >= since && l.date <= today && isUuid(l.id)).map((l) => ({ id: l.id, ownerId: userId, date: l.date, garmentIds: l.garmentIds }));
    const logs = [...friendLogs.map((l) => ({ id: l.id, ownerId: l.owner_id, date: l.worn_on, garmentIds: l.garment_ids, updatedAt: l.updated_at })), ...myLogs];
    const logIds = logs.map((l) => l.id);

    const askedIds = questions.filter((q) => q.askerId === userId).map((q) => q.garmentId);
    const [shared, likes, comments] = await Promise.all([
      fetchShared({ ids: [...friendLogs.flatMap((l) => l.garment_ids), ...askedIds] }),
      logIds.length ? db.from('wear_log_likes').select('wear_log_id, user_id').in('wear_log_id', logIds).then((r) => check(r) as Array<{ wear_log_id: string; user_id: string }>) : Promise.resolve([]),
      logIds.length ? db.from('wear_log_comments').select('id, wear_log_id, author_id, body, created_at').in('wear_log_id', logIds).order('created_at').then((r) => check(r) as Array<{ id: string; wear_log_id: string; author_id: string; body: string; created_at: string }>) : Promise.resolve([]),
    ]);

    const known = new Set([userId, ...profiles.map((p) => p.id)]);
    const extra = await fetchProfiles(comments.map((c) => c.author_id).filter((id) => !known.has(id)));
    const people = [myCard(), ...[...profiles, ...extra].map(rowToPerson)];

    const posts = buildFeed({
      me: userId,
      today,
      people,
      logs,
      garments: [...shared.map((s) => s.garment), ...closet.garments],
      likes: likes.map((l) => ({ wearLogId: l.wear_log_id, userId: l.user_id })),
      comments: comments.map((c) => ({ id: c.id, wearLogId: c.wear_log_id, authorId: c.author_id, body: c.body, createdAt: c.created_at })),
    });

    if (useSocial.getState().userId !== userId) return; // signed out meanwhile
    useSocial.setState((s) => ({
      status: 'ready',
      graph,
      feed: posts.filter((p) => p.person.id !== userId),
      mine: posts.filter((p) => p.person.id === userId),
      questions,
      shared: { ...s.shared, ...remember(shared) },
      people: { ...s.people, ...Object.fromEntries(people.map((p) => [p.id, p])) },
      loadedAt: Date.now(),
    }));
  } catch (e) {
    console.warn('[social] load failed', e);
    useSocial.setState({ status: isNetworkError(e) ? 'offline' : 'error' });
  }
}

const STALE_MS = 20_000;

/** Loads social data when a social screen comes into view, if it's missing, stale or someone else's. */
export function useSocialLoader(mode: SocialMode) {
  const account = useCloset((s) => s.account?.userId ?? null);
  useFocusEffect(
    useCallback(() => {
      if (mode !== 'live' || !account) return;
      const s = useSocial.getState();
      if (s.userId !== account || Date.now() - s.loadedAt > STALE_MS) void refreshSocial();
    }, [mode, account]),
  );
}

// ---------------------------------------------------------------------------------------------
// Follows
// ---------------------------------------------------------------------------------------------

function patchPerson(id: string, follow: FollowState) {
  useSocial.setState((s) => {
    const person = [...s.graph.following, ...s.graph.requested, ...s.graph.followers, ...s.graph.requests].find((p) => p.id === id);
    return { relations: { ...s.relations, [id]: follow }, ...(person ? { graph: applyFollow(s.graph, person, follow) } : {}) };
  });
}

function setRelation(id: string, follow: FollowState) {
  useSocial.setState((s) => ({ relations: { ...s.relations, [id]: follow } }));
}

/** Follow (public account) or request (private). Returns the new state. */
export async function follow(person: SocialPerson): Promise<FollowState> {
  const userId = me();
  const before = useSocial.getState().graph;
  const guess = followResult(person.isPrivate);
  useSocial.setState((s) => ({ graph: applyFollow(s.graph, person, guess), relations: { ...s.relations, [person.id]: guess } }));
  try {
    const row = check(await supabase!.from('follows').insert({ follower_id: userId, followee_id: person.id }).select('status').single()) as { status: FollowEdgeRow['status'] };
    const actual: FollowState = row.status === 'accepted' ? 'following' : 'requested';
    if (actual !== guess) patchPerson(person.id, actual);
    if (actual === 'following') void refreshSocial();
    return actual;
  } catch (e) {
    useSocial.setState({ graph: before });
    setRelation(person.id, person.follow);
    throw e;
  }
}

/** Unfollow or cancel a request. */
export async function unfollow(person: SocialPerson): Promise<void> {
  const userId = me();
  const before = useSocial.getState();
  useSocial.setState((s) => ({ graph: applyFollow(s.graph, person, 'none'), feed: s.feed.filter((p) => p.person.id !== person.id), relations: { ...s.relations, [person.id]: 'none' } }));
  try {
    check(await supabase!.from('follows').delete().eq('follower_id', userId).eq('followee_id', person.id));
  } catch (e) {
    useSocial.setState({ graph: before.graph, feed: before.feed, relations: before.relations });
    throw e;
  }
}

/** Approve or decline someone's request. */
export async function answerFollowRequest(personId: string, approve: boolean): Promise<void> {
  const userId = me();
  const before = useSocial.getState().graph;
  useSocial.setState((s) => ({ graph: answerRequest(s.graph, personId, approve) }));
  try {
    const q = supabase!.from('follows');
    check(await (approve ? q.update({ status: 'accepted' }) : q.delete()).eq('follower_id', personId).eq('followee_id', userId));
  } catch (e) {
    useSocial.setState({ graph: before });
    throw e;
  }
}

/** Stop someone from following me. */
export async function removeFollower(personId: string): Promise<void> {
  const userId = me();
  const before = useSocial.getState().graph;
  useSocial.setState((s) => ({ graph: { ...s.graph, followers: s.graph.followers.filter((p) => p.id !== personId) } }));
  try {
    check(await supabase!.from('follows').delete().eq('follower_id', personId).eq('followee_id', userId));
  } catch (e) {
    useSocial.setState({ graph: before });
    throw e;
  }
}

// ---------------------------------------------------------------------------------------------
// Blocking and reports
// ---------------------------------------------------------------------------------------------

export { REPORT_REASONS, type ReportReason } from '@closeteca/core';

export async function block(personId: string): Promise<void> {
  const userId = me();
  check(await supabase!.from('blocks').insert({ blocker_id: userId, blocked_id: personId }));
  useSocial.setState((s) => {
    const drop = (list: SocialPerson[]) => list.filter((p) => p.id !== personId);
    return {
      graph: { following: drop(s.graph.following), requested: drop(s.graph.requested), followers: drop(s.graph.followers), requests: drop(s.graph.requests) },
      feed: s.feed.filter((p) => p.person.id !== personId),
      mine: s.mine.map((p) => ({ ...p, comments: p.comments.filter((c) => c.author.id !== personId) })),
      relations: { ...s.relations, [personId]: 'none' },
    };
  });
}

export interface BlockedPerson extends PersonSummary {
  blockedAt: string;
}

export async function listBlocked(): Promise<BlockedPerson[]> {
  me();
  // Blocked people's profiles are hidden from me, except through this.
  const rows = check(await supabase!.rpc('blocked_profiles')) as Array<{ id: string; handle: string; name: string; avatar_hue: number; blocked_at: string }>;
  return rows.map((r) => ({ id: r.id, handle: r.handle, name: r.name || r.handle, avatarHue: r.avatar_hue, blockedAt: r.blocked_at }));
}

export async function unblock(personId: string): Promise<void> {
  const userId = me();
  check(await supabase!.from('blocks').delete().eq('blocker_id', userId).eq('blocked_id', personId));
}

export async function report(target: { profileId?: string; garmentId?: string; questionId?: string; commentId?: string }, reason: ReportReason): Promise<void> {
  const userId = me();
  check(
    await supabase!.from('reports').insert({
      reporter_id: userId,
      profile_id: target.profileId ?? null,
      garment_id: target.garmentId ?? null,
      question_id: target.questionId ?? null,
      comment_id: target.commentId ?? null,
      reason,
    }),
  );
}

// ---------------------------------------------------------------------------------------------
// Likes and comments
// ---------------------------------------------------------------------------------------------

function patchPost(id: string, fn: (p: FeedPost) => FeedPost) {
  useSocial.setState((s) => ({ feed: s.feed.map((p) => (p.id === id ? fn(p) : p)), mine: s.mine.map((p) => (p.id === id ? fn(p) : p)) }));
}

export function findPost(id: string | undefined, mode: SocialMode): FeedPost | undefined {
  if (!id) return undefined;
  if (mode === 'demo') return demoPosts().find((p) => p.id === id);
  const s = useSocial.getState();
  return [...s.mine, ...s.feed].find((p) => p.id === id);
}

export async function toggleLikeOn(post: FeedPost, mode: SocialMode): Promise<void> {
  if (mode === 'demo') {
    useSocial.setState((s) => ({ demoLiked: post.likedByMe ? s.demoLiked.filter((id) => id !== post.id) : [...s.demoLiked, post.id] }));
    return;
  }
  const userId = me();
  patchPost(post.id, toggleLike);
  try {
    const table = supabase!.from('wear_log_likes');
    check(await (post.likedByMe ? table.delete().eq('wear_log_id', post.id).eq('user_id', userId) : table.insert({ wear_log_id: post.id, user_id: userId })));
  } catch (e) {
    patchPost(post.id, () => post);
    throw e;
  }
}

export async function addComment(post: FeedPost, text: string, mode: SocialMode): Promise<void> {
  const body = cleanText(text);
  if (!body) return;
  if (mode === 'demo') {
    const comment: FeedComment = { id: `c_${Date.now()}`, author: { ...myCard(), id: 'me' }, body, createdAt: new Date().toISOString(), canDelete: true };
    useSocial.setState((s) => ({ demoComments: { ...s.demoComments, [post.id]: [...(s.demoComments[post.id] ?? []), comment] } }));
    return;
  }
  const userId = me();
  const row = check(await supabase!.from('wear_log_comments').insert({ wear_log_id: post.id, author_id: userId, body }).select('id, created_at').single()) as { id: string; created_at: string };
  patchPost(post.id, (p) => ({ ...p, comments: [...p.comments, { id: row.id, author: myCard(), body, createdAt: row.created_at, canDelete: true }] }));
}

export async function deleteComment(post: FeedPost, commentId: string, mode: SocialMode): Promise<void> {
  if (mode === 'demo') {
    useSocial.setState((s) => ({ demoComments: { ...s.demoComments, [post.id]: (s.demoComments[post.id] ?? []).filter((c) => c.id !== commentId) } }));
    return;
  }
  me();
  patchPost(post.id, (p) => ({ ...p, comments: p.comments.filter((c) => c.id !== commentId) }));
  try {
    check(await supabase!.from('wear_log_comments').delete().eq('id', commentId));
  } catch (e) {
    patchPost(post.id, () => post);
    throw e;
  }
}

// ---------------------------------------------------------------------------------------------
// "Where is it from?"
// ---------------------------------------------------------------------------------------------

export async function askWhereFrom(garment: SharedGarment, message: string): Promise<void> {
  const userId = me();
  const text = cleanText(message, QUESTION_MAX);
  const row = check(
    await supabase!.from('where_from_questions').insert({ garment_id: garment.garment.id, owner_id: garment.ownerId, asker_id: userId, message: text }).select('*').single(),
  ) as QuestionRow;
  useSocial.setState((s) => ({ questions: [rowToQuestion(row), ...s.questions], shared: { ...s.shared, [garment.garment.id]: garment } }));
}

export async function answerQuestion(id: string, answer: { text: string; store?: string; url?: string }): Promise<void> {
  me();
  const patch = { answer: cleanText(answer.text, ANSWER_MAX), answer_store: answer.store?.trim() || null, answer_url: answer.url || null, status: 'answered' as const };
  const row = check(await supabase!.from('where_from_questions').update(patch).eq('id', id).select('*').single()) as QuestionRow;
  useSocial.setState((s) => ({ questions: s.questions.map((q) => (q.id === id ? rowToQuestion(row) : q)) }));
}

export async function dismissQuestion(id: string): Promise<void> {
  me();
  const before = useSocial.getState().questions;
  useSocial.setState((s) => ({ questions: s.questions.map((q) => (q.id === id ? { ...q, status: 'dismissed' as const } : q)) }));
  try {
    check(await supabase!.from('where_from_questions').update({ status: 'dismissed' }).eq('id', id));
  } catch (e) {
    useSocial.setState({ questions: before });
    throw e;
  }
}

/** Answers I've now read stop counting in the badge. */
export async function markAnswersSeen(): Promise<void> {
  const userId = accountId();
  if (!supabase || !userId) return;
  const unread = useSocial.getState().questions.filter((q) => q.askerId === userId && q.status === 'answered' && !q.seenAt);
  if (unread.length === 0) return;
  const now = new Date().toISOString();
  useSocial.setState((s) => ({ questions: s.questions.map((q) => (unread.some((u) => u.id === q.id) ? { ...q, seenAt: now } : q)) }));
  try {
    check(await supabase.from('where_from_questions').update({ seen_at: now }).in('id', unread.map((q) => q.id)));
  } catch (e) {
    console.warn('[social] mark seen failed', e);
  }
}

/** A garment from someone else's closet: from memory, or fetched if I can see it. */
export async function loadSharedGarment(id: string): Promise<SharedGarment | undefined> {
  const cached = useSocial.getState().shared[id];
  if (cached) return cached;
  if (!supabase || !accountId()) return undefined;
  const [found] = await fetchShared({ ids: [id] });
  if (!found) return undefined;
  const owner = useSocial.getState().people[found.ownerId] ? [] : (await fetchProfiles([found.ownerId])).map(rowToPerson);
  useSocial.setState((s) => ({ shared: { ...s.shared, [id]: found }, people: { ...s.people, ...Object.fromEntries(owner.map((p) => [p.id, p])) } }));
  return found;
}

// ---------------------------------------------------------------------------------------------
// Search and profiles
// ---------------------------------------------------------------------------------------------

export async function searchPeople(query: string, mode: SocialMode): Promise<SocialPerson[]> {
  const q = normalizeQuery(query);
  if (!q) return [];
  if (mode === 'demo') {
    const following = useCloset.getState().following;
    return demoPeople(socialData().friends, following).filter((p) => p.handle.includes(q) || p.name.toLowerCase().includes(q));
  }
  me();
  const rows = check(await supabase!.rpc('search_profiles', { q })) as Array<ProfileCardRow & { follow: FollowEdgeRow['status'] | null; follows_me: boolean }>;
  return rows.map((r) => ({ ...rowToPerson(r), follow: r.follow === 'accepted' ? 'following' : r.follow === 'pending' ? 'requested' : 'none', followsMe: r.follows_me }));
}

export interface PersonPage {
  person: SocialPerson;
  counts: { followers: number; following: number } | null;
  garments: SharedGarment[];
  /** Private account I don't follow: nothing to show but the request button. */
  locked: boolean;
}

async function loadPerson(id: string): Promise<PersonPage | null> {
  const userId = me();
  const db = supabase!;
  const [cards, edges, counts] = await Promise.all([
    fetchProfiles([id]),
    db.from('follows').select('follower_id, followee_id, status, created_at').or(`and(follower_id.eq.${userId},followee_id.eq.${id}),and(follower_id.eq.${id},followee_id.eq.${userId})`).then((r) => check(r) as FollowEdgeRow[]),
    db.rpc('follow_counts', { target: id }).then((r) => (check(r) as Array<{ followers: number; following: number }>)[0] ?? null),
  ]);
  const card = cards[0];
  if (!card) return null;
  const out = edges.find((e) => e.follower_id === userId);
  const person: SocialPerson = {
    ...rowToPerson(card),
    follow: !out ? 'none' : out.status === 'accepted' ? 'following' : 'requested',
    followsMe: edges.some((e) => e.follower_id === id && e.status === 'accepted'),
  };
  const garments = await fetchShared({ owner: id });
  useSocial.setState((s) => ({ shared: { ...s.shared, ...remember(garments) }, people: { ...s.people, [id]: person }, relations: { ...s.relations, [id]: person.follow } }));
  return { person, counts, garments, locked: person.isPrivate && person.follow !== 'following' };
}

type PersonResult = { id: string; page: PersonPage | null; failed: boolean };

/** Someone's profile and the part of their closet I can see. */
export function usePerson(id: string | undefined, mode: SocialMode) {
  const [result, setResult] = useState<PersonResult | null>(null);
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    if (!id || mode !== 'live') return;
    let alive = true;
    loadPerson(id).then(
      (page) => alive && setResult({ id, page, failed: false }),
      (e) => {
        console.warn('[social] person failed', e);
        if (alive) setResult({ id, page: null, failed: true });
      },
    );
    return () => {
      alive = false;
    };
  }, [id, mode, nonce]);
  const reload = () => setNonce((n) => n + 1);
  if (mode === 'demo') return { page: demoPerson(id), loading: false, failed: false, reload };
  const current = result?.id === id ? result : null;
  return { page: current?.page ?? null, loading: !current, failed: current?.failed ?? false, reload };
}

// ---------------------------------------------------------------------------------------------
// Demo shapes
// ---------------------------------------------------------------------------------------------

function demoPosts(): FeedPost[] {
  const { demoLiked, demoComments } = useSocial.getState();
  return demoFeed(socialData().friends, localToday(), demoLiked).map((p) => ({ ...p, comments: demoComments[p.id] ?? [] }));
}

function demoPerson(id: string | undefined): PersonPage | null {
  const friend = socialData().friends.find((f) => f.id === id);
  if (!friend) return null;
  const following = useCloset.getState().following;
  const [person] = demoPeople([friend], following);
  return { person: person!, counts: null, garments: friend.closet.map((garment) => ({ garment, ownerId: friend.id })), locked: false };
}

export function findDemoGarment(id: string | undefined): SharedGarment | undefined {
  for (const friend of socialData().friends) {
    const garment = friend.closet.find((g) => g.id === id);
    if (garment) return { garment, ownerId: friend.id };
  }
  return undefined;
}

export interface SocialView {
  status: LoadStatus;
  graph: SocialGraph;
  feed: FeedPost[];
  mine: FeedPost[];
  questions: WhereFromQuestion[];
  /** The avatar row: who I follow (the demo shows every sample friend). */
  stories: SocialPerson[];
}

/** What the social tab shows, in either mode. */
export function useSocialView(mode: SocialMode): SocialView {
  const { locale } = useI18n();
  const live = useSocial();
  const following = useCloset((s) => s.following);
  const account = useCloset((s) => s.account?.userId ?? null);
  if (mode === 'live') {
    // Never show the previous account's people while the new one loads.
    if (live.userId !== account) return { status: 'loading', graph: EMPTY_GRAPH, feed: [], mine: [], questions: [], stories: [] };
    return { status: live.status, graph: live.graph, feed: live.feed, mine: live.mine, questions: live.questions, stories: live.graph.following };
  }
  const friends = socialData(locale).friends;
  const people = demoPeople(friends, following);
  return {
    status: 'ready',
    graph: { ...EMPTY_GRAPH, following: people.filter((p) => p.follow === 'following'), followers: people },
    feed: demoFeed(friends, localToday(), live.demoLiked).map((p) => ({ ...p, comments: live.demoComments[p.id] ?? [] })),
    mine: [],
    questions: [],
    stories: people,
  };
}

/** The person whose name to show for a question or garment. */
export function personName(id: string): string {
  const p = useSocial.getState().people[id] ?? socialData().friends.find((f) => f.id === id);
  return p?.name ?? '';
}
