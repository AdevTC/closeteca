import type { ISODate } from './types';

/**
 * "Download my data": the document export_my_data() returns, plus a temporary link next to each
 * garment picture so the file is useful on its own. The pictures live in private storage; the
 * links stop working after a few days, the file doesn't.
 */
export interface DataExport {
  format: 'closeteca-export';
  version: number;
  exported_at: string;
  garments: ExportedGarment[];
  [section: string]: unknown;
}

export interface ExportedGarment {
  image_path?: string | null;
  image_url?: string;
  [field: string]: unknown;
}

/** How long the picture links in an export keep working. */
export const EXPORT_LINK_DAYS = 7;

export function isDataExport(value: unknown): value is DataExport {
  const v = value as Partial<DataExport> | null;
  return typeof v === 'object' && v !== null && v.format === 'closeteca-export' && Array.isArray(v.garments);
}

/** Every stored picture the export points at, once each. */
export function exportImagePaths(data: DataExport): string[] {
  return [...new Set(data.garments.map((g) => g.image_path).filter((p): p is string => typeof p === 'string' && p.length > 0))];
}

/** Postgres sorts JSON keys by length; a person reads the file top to bottom, so these go first. */
const LEAD = ['format', 'version', 'exported_at', 'image_links_expire_at', 'account', 'profile', 'garments', 'wear_logs', 'outfits', 'planned_outfits', 'size_passport'];

/**
 * The export with `image_url` next to each `image_path` that got a link, when they expire, and
 * the sections in reading order.
 */
export function withImageLinks(data: DataExport, links: Record<string, string>, expiresAt: string): DataExport {
  const linked: DataExport = {
    ...data,
    image_links_expire_at: expiresAt,
    garments: data.garments.map((g) => (g.image_path && links[g.image_path] ? { ...g, image_url: links[g.image_path] } : g)),
  };
  const keys = [...LEAD.filter((k) => k in linked), ...Object.keys(linked).filter((k) => !LEAD.includes(k))];
  return Object.fromEntries(keys.map((k) => [k, linked[k]])) as DataExport;
}

/** closeteca-carla.vidal-2026-12-09.json */
export function exportFileName(handle: string, date: ISODate): string {
  const safe = handle.replace(/[^a-z0-9._-]/gi, '') || 'export';
  return `closeteca-${safe}-${date}.json`;
}
