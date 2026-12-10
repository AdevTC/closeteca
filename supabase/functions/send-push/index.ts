// Sends one activity item to the recipient's phones through Expo's push service. Called by the
// database (trigger activity_push, via pg_net) with a shared secret, never by the app.
//
// Secrets: PUSH_WEBHOOK_SECRET (the same value as the Vault secret push_webhook_secret) and,
// if enhanced push security is on in the Expo dashboard, EXPO_ACCESS_TOKEN.

import { ACTIVITY_COPY, DEFAULT_PUSH_PREFS, activityPath, fill, isActivityKind, pushCategory } from '../_shared/activity.ts';
import { adminClient, fail, json } from '../_shared/http.ts';
import { requestLocale } from '../_shared/locale.ts';

// EXPO_PUSH_URL only exists to point local tests at a stand-in.
const EXPO_PUSH_URL = Deno.env.get('EXPO_PUSH_URL') ?? 'https://exp.host/--/api/v2/push/send';
const BATCH = 100;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface PushMessage {
  to: string;
  title: string;
  body?: string;
  data: { url: string; activityId: string };
  sound: 'default';
  badge: number;
  channelId: string;
  priority: 'high';
}

type Ticket = { status: 'ok'; id: string } | { status: 'error'; message: string; details?: { error?: string } };

/** Compares without leaking how many leading characters matched. */
function sameSecret(given: string, expected: string): boolean {
  const a = new TextEncoder().encode(given);
  const b = new TextEncoder().encode(expected);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}

async function send(messages: PushMessage[]): Promise<Ticket[]> {
  const token = Deno.env.get('EXPO_ACCESS_TOKEN');
  const tickets: Ticket[] = [];
  for (let i = 0; i < messages.length; i += BATCH) {
    const res = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(messages.slice(i, i + BATCH)),
    });
    if (!res.ok) throw new Error(`Expo push ${res.status}: ${await res.text()}`);
    const payload = (await res.json()) as { data?: Ticket[] };
    tickets.push(...(payload.data ?? []));
  }
  return tickets;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return fail('bad_request', 405);
  const secret = Deno.env.get('PUSH_WEBHOOK_SECRET');
  if (!secret || !sameSecret(req.headers.get('x-push-secret') ?? '', secret)) return fail('unauthorized', 401);

  const body = (await req.json().catch(() => null)) as { activity_id?: unknown } | null;
  const id = body?.activity_id;
  if (typeof id !== 'string' || !UUID.test(id)) return fail('bad_request', 400);

  const admin = adminClient();
  try {
    const { data: item, error } = await admin
      .from('activity')
      .select('id, kind, recipient_id, actor_id, wear_log_id, question_id, subject, preview, read_at')
      .eq('id', id)
      .maybeSingle();
    if (error) throw error;
    // Gone (undone, deleted) or already seen in the app: nothing to say.
    const kind: unknown = item?.kind;
    if (!item || item.read_at || !isActivityKind(kind)) return json({ sent: 0 });

    const [people, tokens, blocks, unread] = await Promise.all([
      admin.from('profiles').select('id, name, handle, push_prefs, suspended_at').in('id', [item.recipient_id, item.actor_id]),
      admin.from('push_tokens').select('token, locale').eq('user_id', item.recipient_id),
      admin
        .from('blocks')
        .select('blocker_id')
        .or(`and(blocker_id.eq.${item.recipient_id},blocked_id.eq.${item.actor_id}),and(blocker_id.eq.${item.actor_id},blocked_id.eq.${item.recipient_id})`),
      admin.from('activity').select('id', { count: 'exact', head: true }).eq('recipient_id', item.recipient_id).is('read_at', null),
    ]);
    for (const r of [people, tokens, blocks, unread]) if (r.error) throw r.error;

    const recipient = people.data?.find((p) => p.id === item.recipient_id);
    const actor = people.data?.find((p) => p.id === item.actor_id);
    if (!recipient || !actor || actor.suspended_at || (blocks.data?.length ?? 0) > 0 || !tokens.data?.length) return json({ sent: 0 });

    const prefs = { ...DEFAULT_PUSH_PREFS, ...(recipient.push_prefs as Record<string, boolean> | null) };
    if (prefs[pushCategory(kind)] !== true) return json({ sent: 0 });

    const values = { name: actor.name || actor.handle, subject: item.subject ?? '' };
    const url = activityPath(kind, { actorId: item.actor_id, wearLogId: item.wear_log_id ?? undefined, questionId: item.question_id ?? undefined });
    const messages: PushMessage[] = tokens.data.map((t) => ({
      to: t.token,
      title: fill(ACTIVITY_COPY[requestLocale(t.locale)][kind], values),
      ...(item.preview ? { body: item.preview } : {}),
      data: { url, activityId: item.id },
      sound: 'default',
      badge: unread.count ?? 1,
      channelId: 'social',
      priority: 'high',
    }));

    const tickets = await send(messages);
    // Tickets come back in message order. Phones that uninstalled the app stop getting sends.
    const gone = tickets.flatMap((t, i) => (t.status === 'error' && t.details?.error === 'DeviceNotRegistered' ? [messages[i]!.to] : []));
    if (gone.length) await admin.from('push_tokens').delete().in('token', gone);
    for (const t of tickets) if (t.status === 'error' && t.details?.error !== 'DeviceNotRegistered') console.error('push ticket error', t.message);
    return json({ sent: tickets.filter((t) => t.status === 'ok').length, removed: gone.length });
  } catch (e) {
    console.error('send-push failed', e);
    return fail('internal', 500);
  }
});
