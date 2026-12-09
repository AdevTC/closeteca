import { describe, expect, it } from 'vitest';

import {
  activityPath,
  demoActivity,
  groupByRecency,
  parsePushPrefs,
  pushCategory,
  rowsToActivity,
  unreadCount,
  ACTIVITY_KINDS,
  DEFAULT_PUSH_PREFS,
  type ActivityRow,
} from './activity';
import { demoFriends } from './demo';

const row = (over: Partial<ActivityRow>): ActivityRow => ({
  id: 'a1',
  kind: 'comment',
  actor_id: 'bruno',
  wear_log_id: 'log1',
  question_id: null,
  subject: null,
  preview: '  Qué bien te queda ',
  created_at: '2026-12-09T10:00:00.000Z',
  read_at: null,
  ...over,
});
const bruno = { id: 'bruno', handle: 'bruno', name: 'Bruno', avatarHue: 200 };

describe('activity', () => {
  it('maps rows to items with where each one leads, newest first', () => {
    const items = rowsToActivity(
      [
        row({}),
        row({ id: 'a2', kind: 'follow_request', wear_log_id: null, preview: null, created_at: '2026-12-09T11:00:00.000Z', read_at: '2026-12-09T11:05:00.000Z' }),
        row({ id: 'a3', actor_id: 'gone' }),
      ],
      { bruno },
    );
    expect(items.map((i) => [i.id, i.path, i.read])).toEqual([
      ['a2', '/people?tab=requests', true],
      ['a1', '/comments/log1', false],
    ]);
    expect(items[1]!.preview).toBe('Qué bien te queda');
    expect(unreadCount(items)).toBe(1);
  });

  it('routes every kind somewhere, with fallbacks when the target is unknown', () => {
    const paths = ACTIVITY_KINDS.map((k) => activityPath(k, { actorId: 'p1' }));
    expect(paths).toEqual(['/people?tab=requests', '/friend/p1', '/friend/p1', '/social', '/social', '/questions', '/questions']);
    expect(activityPath('question', { actorId: 'p1', questionId: 'q1' })).toBe('/answer/q1');
  });

  it('groups by day', () => {
    const items = rowsToActivity(
      [
        row({ id: 't', created_at: '2026-12-09T08:00:00.000Z' }),
        row({ id: 'y', created_at: '2026-12-08T08:00:00.000Z' }),
        row({ id: 'w', created_at: '2026-12-04T08:00:00.000Z' }),
        row({ id: 'e', created_at: '2026-11-20T08:00:00.000Z' }),
      ],
      { bruno },
    );
    const groups = groupByRecency(items, '2026-12-09', (iso) => iso.slice(0, 10));
    expect(groups.map((g) => [g.group, g.items.map((i) => i.id)])).toEqual([
      ['today', ['t']],
      ['yesterday', ['y']],
      ['week', ['w']],
      ['earlier', ['e']],
    ]);
  });

  it('push preferences: categories, defaults and junk', () => {
    expect(ACTIVITY_KINDS.map(pushCategory)).toEqual(['follows', 'follows', 'follows', 'comments', 'likes', 'questions', 'questions']);
    expect(parsePushPrefs({ likes: true, comments: 'no', spam: true })).toEqual({ ...DEFAULT_PUSH_PREFS, likes: true });
    expect(parsePushPrefs(null)).toEqual(DEFAULT_PUSH_PREFS);
  });

  it('demo activity uses the sample friends and the given texts', () => {
    const items = demoActivity(demoFriends('2026-12-09'), new Date('2026-12-09T12:00:00.000Z'), { comment: 'Hola', answer: (s) => `En ${s}` });
    expect(items.length).toBeGreaterThanOrEqual(4);
    expect(items.find((i) => i.kind === 'comment')?.preview).toBe('Hola');
    expect(items.find((i) => i.kind === 'answer')?.preview).toMatch(/^En /);
    expect(unreadCount(items)).toBe(2);
  });
});
