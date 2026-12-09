import { describe, expect, it } from 'vitest';

import * as pushActivity from '../../../supabase/functions/_shared/activity.ts';
import * as vocab from '../../../supabase/functions/_shared/vocab.ts';
import { ACTIVITY_KINDS, activityPath, DEFAULT_PUSH_PREFS, pushCategory } from './activity';
import { en } from './i18n/en';
import { es } from './i18n/es';
import { WEARABLE } from './laundry';
import { CATEGORIES } from './taxonomy';

// The Edge Functions run on Deno and can't import this package, so they keep their own copy of
// the vocabularies the AI answers in. These tests fail the moment the two drift apart.
describe('backend vocab parity', () => {
  it('categories', () => expect([...vocab.CATEGORY_IDS].sort()).toEqual(CATEGORIES.map((c) => c.id).sort()));
  it('patterns', () => expect([...vocab.PATTERNS].sort()).toEqual(Object.keys(es.pattern).sort()));
  it('seasons', () => expect([...vocab.SEASONS].sort()).toEqual(Object.keys(es.season).sort()));
  it('styles', () => expect([...vocab.STYLES].sort()).toEqual(Object.keys(es.style).sort()));
  it('occasions', () => expect([...vocab.OCCASIONS].sort()).toEqual(Object.keys(es.occasion).sort()));
  it('statuses', () => expect([...vocab.STATUSES].sort()).toEqual(Object.keys(es.status).sort()));
  it('wearable statuses', () => expect([...vocab.WEARABLE_STATUSES].sort()).toEqual([...WEARABLE].sort()));
});

describe('push activity parity', () => {
  it('kinds and defaults', () => {
    expect([...pushActivity.ACTIVITY_KINDS]).toEqual([...ACTIVITY_KINDS]);
    expect(pushActivity.DEFAULT_PUSH_PREFS).toEqual(DEFAULT_PUSH_PREFS);
  });
  it('categories and paths', () => {
    for (const kind of ACTIVITY_KINDS) {
      expect(pushActivity.pushCategory(kind)).toBe(pushCategory(kind));
      for (const t of [{ actorId: 'p' }, { actorId: 'p', wearLogId: 'w', questionId: 'q' }]) {
        expect(pushActivity.activityPath(kind, t)).toBe(activityPath(kind, t));
      }
    }
  });
  it('copy matches the app in both languages', () => {
    for (const kind of ACTIVITY_KINDS) {
      expect(pushActivity.ACTIVITY_COPY.es[kind]).toBe(es.activity[`text_${kind}`]);
      expect(pushActivity.ACTIVITY_COPY.en[kind]).toBe(en.activity[`text_${kind}`]);
    }
  });
});
