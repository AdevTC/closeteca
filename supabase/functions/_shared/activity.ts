// Activity copy and routing for push. Deno can't import @closeteca/core, so this mirrors
// packages/core/src/activity.ts and the `activity.text_*` strings of its i18n;
// packages/core/src/backend-parity.test.ts fails if they drift apart.

import type { Locale } from './locale.ts';

export const ACTIVITY_KINDS = ['follow_request', 'follow_accepted', 'new_follower', 'comment', 'like', 'question', 'answer'] as const;
export type ActivityKind = (typeof ACTIVITY_KINDS)[number];

export type PushCategory = 'follows' | 'comments' | 'questions' | 'likes';
export const DEFAULT_PUSH_PREFS: Record<PushCategory, boolean> = { follows: true, comments: true, questions: true, likes: false };

export const isActivityKind = (value: unknown): value is ActivityKind => (ACTIVITY_KINDS as readonly unknown[]).includes(value);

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

export function activityPath(kind: ActivityKind, t: { actorId: string; wearLogId?: string; questionId?: string }): string {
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

export const ACTIVITY_COPY: Record<Locale, Record<ActivityKind, string>> = {
  es: {
    follow_request: '{{name}} quiere seguirte',
    follow_accepted: '{{name}} ha aceptado tu solicitud',
    new_follower: '{{name}} ha empezado a seguirte',
    comment: '{{name}} ha comentado tu outfit',
    like: 'A {{name}} le gusta tu outfit',
    question: '{{name}} quiere saber de dónde es «{{subject}}»',
    answer: '{{name}} te ha dicho de dónde es «{{subject}}»',
  },
  en: {
    follow_request: '{{name}} wants to follow you',
    follow_accepted: '{{name}} accepted your request',
    new_follower: '{{name}} started following you',
    comment: '{{name}} commented on your outfit',
    like: '{{name}} likes your outfit',
    question: '{{name}} wants to know where “{{subject}}” is from',
    answer: '{{name}} told you where “{{subject}}” is from',
  },
  fr: {
    follow_request: '{{name}} veut te suivre',
    follow_accepted: '{{name}} a accepté ta demande',
    new_follower: '{{name}} a commencé à te suivre',
    comment: '{{name}} a commenté ta tenue',
    like: '{{name}} aime ta tenue',
    question: '{{name}} veut savoir d’où vient « {{subject}} »',
    answer: '{{name}} t’a dit d’où vient « {{subject}} »',
  },
  it: {
    follow_request: '{{name}} vuole seguirti',
    follow_accepted: '{{name}} ha accettato la tua richiesta',
    new_follower: '{{name}} ha iniziato a seguirti',
    comment: '{{name}} ha commentato il tuo outfit',
    like: 'A {{name}} piace il tuo outfit',
    question: '{{name}} vuole sapere da dove viene «{{subject}}»',
    answer: '{{name}} ti ha detto da dove viene «{{subject}}»',
  },
  de: {
    follow_request: '{{name}} möchte dir folgen',
    follow_accepted: '{{name}} hat deine Anfrage angenommen',
    new_follower: '{{name}} folgt dir jetzt',
    comment: '{{name}} hat dein Outfit kommentiert',
    like: '{{name}} gefällt dein Outfit',
    question: '{{name}} möchte wissen, woher „{{subject}}“ ist',
    answer: '{{name}} hat dir gesagt, woher „{{subject}}“ ist',
  },
  pt: {
    follow_request: '{{name}} quer seguir-te',
    follow_accepted: '{{name}} aceitou o teu pedido',
    new_follower: '{{name}} começou a seguir-te',
    comment: '{{name}} comentou o teu look',
    like: '{{name}} gosta do teu look',
    question: '{{name}} quer saber de onde é «{{subject}}»',
    answer: '{{name}} disse-te de onde é «{{subject}}»',
  },
};

/** Fills {{name}}-style slots; unknown slots become empty. */
export function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => values[key] ?? '');
}
