import { describe, expect, it } from 'vitest';

import { decisionsFor, durationParts, groupQueue, queueSummary, slaStatus, type QueueRow } from './moderation';

const row = (over: Partial<QueueRow>): QueueRow => ({
  id: 'r1',
  created_at: '2026-12-09T10:00:00.000Z',
  reason: 'spam',
  details: null,
  target_kind: 'comment',
  target_id: 'c1',
  snapshot: 'Compra seguidores',
  content: 'Compra seguidores',
  content_exists: true,
  garment_image: null,
  reporter_id: 'ana',
  reporter_handle: 'ana',
  profile_id: 'bruno',
  profile_handle: 'bruno',
  profile_name: 'Bruno',
  profile_avatar_hue: 200,
  profile_suspended: false,
  previous_actions: 0,
  ...over,
});

describe('24-hour deadline', () => {
  it('counts down from the report and flags the last hours and overdue cases', () => {
    const s = slaStatus('2026-12-09T10:00:00.000Z', new Date('2026-12-10T07:00:00.000Z'));
    expect(s).toMatchObject({ deadline: '2026-12-10T10:00:00.000Z', overdue: false, urgent: true });
    expect(durationParts(s.remainingMs)).toEqual({ hours: 3, minutes: 0 });
    expect(slaStatus('2026-12-09T10:00:00.000Z', new Date('2026-12-09T12:00:00.000Z')).urgent).toBe(false);
    const late = slaStatus('2026-12-09T10:00:00.000Z', new Date('2026-12-10T11:30:00.000Z'));
    expect(late.overdue).toBe(true);
    expect(durationParts(late.remainingMs)).toEqual({ hours: 1, minutes: 30 });
  });
});

describe('queue', () => {
  const rows: QueueRow[] = [
    row({ id: 'r2', created_at: '2026-12-09T12:00:00.000Z', reason: 'harassment', reporter_id: 'carla', reporter_handle: 'carla' }),
    row({ id: 'r1' }),
    row({ id: 'r3', created_at: '2026-12-09T09:00:00.000Z', target_kind: 'profile', target_id: 'bruno', content: 'bruno / Bruno', reason: 'impersonation', reporter_id: 'carla' }),
    row({ id: 'r4', created_at: '2026-12-09T13:00:00.000Z', reason: 'harassment', reporter_id: 'dani', details: '  Me insulta  ' }),
  ];

  it('groups reports about the same thing and puts the closest deadline first', () => {
    const cases = groupQueue(rows);
    expect(cases.map((c) => c.key)).toEqual(['profile:bruno', 'comment:c1']);
    const comment = cases[1]!;
    expect(comment.reports.map((r) => r.id)).toEqual(['r1', 'r2', 'r4']);
    expect(comment.deadline).toBe('2026-12-10T10:00:00.000Z');
    expect(comment.reasons).toEqual(['harassment', 'spam']);
    expect(comment.reporters).toBe(3);
    expect(comment.reports[2]!.details).toBe('Me insulta');
  });

  it('shows the snapshot when the content is already gone', () => {
    const [c] = groupQueue([row({ content_exists: false, content: null, target_id: null, snapshot: 'Insulto borrado' })]);
    expect(c).toMatchObject({ contentExists: false, content: 'Insulto borrado' });
  });

  it('offers only the decisions that make sense', () => {
    const [profile, comment] = groupQueue(rows);
    expect(decisionsFor(comment!)).toEqual(['content_removed', 'user_suspended', 'dismissed']);
    expect(decisionsFor(profile!)).toEqual(['user_suspended', 'dismissed']);
    expect(decisionsFor({ ...comment!, contentExists: false, person: { ...comment!.person!, suspended: true } })).toEqual(['dismissed']);
  });

  it('counts open and overdue cases for the badge', () => {
    expect(queueSummary(groupQueue(rows), new Date('2026-12-10T09:30:00.000Z'))).toEqual({ open: 2, overdue: 1 });
  });
});
