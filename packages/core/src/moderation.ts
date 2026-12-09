/**
 * Moderation rules: reports must be reviewed within 24 hours (App Store guideline 1.2), reports
 * about the same thing are decided together, and each kind of target allows different actions.
 */

export type ReportReason = 'spam' | 'inappropriate' | 'harassment' | 'impersonation' | 'other';
/** In the order the report sheet offers them. */
export const REPORT_REASONS: readonly ReportReason[] = ['inappropriate', 'harassment', 'spam', 'impersonation', 'other'];

export type ReportTarget = 'comment' | 'question' | 'garment' | 'profile';
export type ModerationAction = 'dismissed' | 'content_removed' | 'user_suspended' | 'suspension_lifted';
/** What a moderator can decide about an open report (lifting a suspension is separate). */
export type ModerationDecision = Exclude<ModerationAction, 'suspension_lifted'>;

export const MODERATION_SLA_HOURS = 24;
/** Under this much time left, a case is shown as urgent. */
export const MODERATION_URGENT_HOURS = 4;
export const MODERATION_NOTE_MAX = 500;

const HOUR = 3_600_000;

/** A row of the moderation_queue() RPC. */
export interface QueueRow {
  id: string;
  created_at: string;
  reason: ReportReason;
  details: string | null;
  target_kind: ReportTarget;
  target_id: string | null;
  snapshot: string | null;
  content: string | null;
  content_exists: boolean | null;
  garment_image: string | null;
  reporter_id: string;
  reporter_handle: string | null;
  profile_id: string | null;
  profile_handle: string | null;
  profile_name: string | null;
  profile_avatar_hue: number | null;
  profile_suspended: boolean | null;
  previous_actions: number | null;
}

export interface QueueReport {
  id: string;
  createdAt: string;
  reason: ReportReason;
  details?: string;
  reporterHandle?: string;
}

/** Everything reported about one comment, question, garment or profile. */
export interface ModerationCase {
  key: string;
  target: ReportTarget;
  /** Oldest report first: its age sets the deadline. */
  reports: QueueReport[];
  /** The text as it is now, or as it was when reported if it's gone. */
  content: string;
  contentExists: boolean;
  garmentImage?: string;
  person?: { id: string; handle: string; name: string; avatarHue: number; suspended: boolean };
  /** Earlier removals or suspensions against the same person. */
  previousActions: number;
  /** Distinct reasons, most reported first. */
  reasons: ReportReason[];
  reporters: number;
  deadline: string;
}

export interface SlaStatus {
  deadline: string;
  /** Negative once overdue. */
  remainingMs: number;
  overdue: boolean;
  urgent: boolean;
}

export function slaStatus(reportedAt: string, now: Date): SlaStatus {
  const deadline = new Date(new Date(reportedAt).getTime() + MODERATION_SLA_HOURS * HOUR);
  const remainingMs = deadline.getTime() - now.getTime();
  return {
    deadline: deadline.toISOString(),
    remainingMs,
    overdue: remainingMs < 0,
    urgent: remainingMs >= 0 && remainingMs < MODERATION_URGENT_HOURS * HOUR,
  };
}

/** "3 h 20 min" either way (left, or overdue by), for the countdown label. */
export function durationParts(ms: number): { hours: number; minutes: number } {
  const total = Math.max(0, Math.round(Math.abs(ms) / 60_000));
  return { hours: Math.floor(total / 60), minutes: total % 60 };
}

const caseKey = (r: QueueRow): string =>
  r.target_id ? `${r.target_kind}:${r.target_id}` : `${r.target_kind}:gone:${r.profile_id ?? ''}:${r.snapshot ?? r.id}`;

/** Groups the queue into cases, the most pressing (closest to or past its deadline) first. */
export function groupQueue(rows: QueueRow[]): ModerationCase[] {
  const groups = new Map<string, QueueRow[]>();
  for (const r of rows) {
    const key = caseKey(r);
    const list = groups.get(key);
    if (list) list.push(r);
    else groups.set(key, [r]);
  }
  const cases: ModerationCase[] = [];
  for (const [key, list] of groups) {
    list.sort((a, b) => a.created_at.localeCompare(b.created_at));
    const first = list[0]!;
    const counts = new Map<ReportReason, number>();
    for (const r of list) counts.set(r.reason, (counts.get(r.reason) ?? 0) + 1);
    const exists = first.content_exists === true;
    cases.push({
      key,
      target: first.target_kind,
      reports: list.map((r) => ({
        id: r.id,
        createdAt: r.created_at,
        reason: r.reason,
        details: r.details?.trim() || undefined,
        reporterHandle: r.reporter_handle ?? undefined,
      })),
      content: (exists ? first.content : first.snapshot)?.trim() || first.snapshot?.trim() || '',
      contentExists: exists,
      garmentImage: first.target_kind === 'garment' && exists ? first.garment_image ?? undefined : undefined,
      person: first.profile_id
        ? {
            id: first.profile_id,
            handle: first.profile_handle ?? '',
            name: first.profile_name || first.profile_handle || '',
            avatarHue: first.profile_avatar_hue ?? 220,
            suspended: first.profile_suspended === true,
          }
        : undefined,
      previousActions: first.previous_actions ?? 0,
      reasons: [...counts.entries()].sort((a, b) => b[1] - a[1] || REPORT_REASONS.indexOf(a[0]) - REPORT_REASONS.indexOf(b[0])).map(([r]) => r),
      reporters: new Set(list.map((r) => r.reporter_id)).size,
      deadline: new Date(new Date(first.created_at).getTime() + MODERATION_SLA_HOURS * HOUR).toISOString(),
    });
  }
  return cases.sort((a, b) => a.deadline.localeCompare(b.deadline));
}

/** What the moderator may decide for a case, in the order the panel shows them. */
export function decisionsFor(c: Pick<ModerationCase, 'target' | 'contentExists' | 'person'>): ModerationDecision[] {
  const out: ModerationDecision[] = [];
  if (c.target !== 'profile' && c.contentExists) out.push('content_removed');
  if (c.person && !c.person.suspended) out.push('user_suspended');
  out.push('dismissed');
  return out;
}

/** For the badge: open cases and how many are past their deadline. */
export function queueSummary(cases: ModerationCase[], now: Date): { open: number; overdue: number } {
  return { open: cases.length, overdue: cases.filter((c) => new Date(c.deadline).getTime() < now.getTime()).length };
}
