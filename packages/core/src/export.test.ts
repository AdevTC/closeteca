import { describe, expect, it } from 'vitest';

import { exportFileName, exportImagePaths, isDataExport, withImageLinks, type DataExport } from './export';

const data: DataExport = {
  format: 'closeteca-export',
  version: 1,
  exported_at: '2026-12-09T10:00:00Z',
  profile: { handle: 'carla' },
  garments: [
    { name: 'Camisa', image_path: 'u1/a.png' },
    { name: 'Bufanda', image_path: null },
    { name: 'Camisa (copia)', image_path: 'u1/a.png' },
    { name: 'Vaqueros', image_path: 'u1/b.png' },
  ],
};

describe('data export', () => {
  it('recognises what export_my_data() returns', () => {
    expect(isDataExport(data)).toBe(true);
    expect(isDataExport({ format: 'other', garments: [] })).toBe(false);
    expect(isDataExport(null)).toBe(false);
  });

  it('asks for a link to each stored picture once', () => {
    expect(exportImagePaths(data)).toEqual(['u1/a.png', 'u1/b.png']);
  });

  it('puts the link next to the picture and says when it expires', () => {
    const out = withImageLinks(data, { 'u1/a.png': 'https://x/a?token=1' }, '2026-12-16T10:00:00Z');
    expect(out.image_links_expire_at).toBe('2026-12-16T10:00:00Z');
    expect(out.garments.map((g) => g.image_url)).toEqual(['https://x/a?token=1', undefined, 'https://x/a?token=1', undefined]);
    expect(out.profile).toEqual({ handle: 'carla' });
    expect(data.garments[0]).not.toHaveProperty('image_url');
  });

  it('puts what the file is and the account first', () => {
    const out = withImageLinks({ ...data, activity: [] }, {}, '2026-12-16T10:00:00Z');
    expect(Object.keys(out)).toEqual(['format', 'version', 'exported_at', 'image_links_expire_at', 'profile', 'garments', 'activity']);
  });

  it('names the file after the account and the day', () => {
    expect(exportFileName('carla.vidal', '2026-12-09')).toBe('closeteca-carla.vidal-2026-12-09.json');
    expect(exportFileName('../x', '2026-12-09')).toBe('closeteca-..x-2026-12-09.json');
    expect(exportFileName('', '2026-12-09')).toBe('closeteca-export-2026-12-09.json');
  });
});
