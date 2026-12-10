import { describe, expect, it } from 'vitest';

import { garmentDrawing, garmentSvg } from './drawing';
import { SILHOUETTES } from './silhouettes';
import type { Garment } from './types';

const piece = (over: Partial<Pick<Garment, 'category' | 'colors' | 'pattern'>> = {}): Pick<Garment, 'category' | 'colors' | 'pattern'> => ({
  category: 'tshirt',
  colors: [{ hex: '#1F3A93', family: 'blue' }],
  pattern: 'solid',
  ...over,
});

describe('garmentDrawing', () => {
  it('fills the body with the first colour and clips patterns to it', () => {
    const d = garmentDrawing(piece({ pattern: 'striped' }));
    expect(d.clip).toBe(SILHOUETTES.tee.body);
    expect(d.under).toEqual([expect.objectContaining({ type: 'path', d: SILHOUETTES.tee.body, fill: '#1F3A93' })]);
    expect(d.pattern).toHaveLength(13);
    expect(d.pattern.every((s) => s.type === 'rect')).toBe(true);
  });

  it('paints a hoodie hood behind the body and other panels on top', () => {
    const hoodie = garmentDrawing(piece({ category: 'hoodie' }));
    expect(hoodie.under.map((s) => s.type === 'path' && s.d)).toEqual([SILHOUETTES.hoodie.extra, SILHOUETTES.hoodie.body]);
    const sneaker = garmentDrawing(piece({ category: 'sneakers' }));
    expect(sneaker.over[0]).toEqual(expect.objectContaining({ d: SILHOUETTES.sneaker.extra, fill: '#EDEBE6' }));
  });

  it('stitches denim trousers in gold with dashed seams', () => {
    const jeans = garmentDrawing(piece({ category: 'jeans', pattern: 'denim' }));
    const seams = jeans.over.filter((s) => s.type === 'path' && s.fill === 'none');
    expect(seams.length).toBe(SILHOUETTES.pants.details.length);
    expect(seams.every((s) => s.type === 'path' && s.stroke === '#D6A55A' && s.strokeDasharray === '2 1.6')).toBe(true);
  });

  it('falls back to grey when the colour is missing or not a hex colour', () => {
    expect(garmentDrawing(piece({ colors: [] })).under[0]).toEqual(expect.objectContaining({ fill: '#8E9096' }));
    expect(garmentDrawing(piece({ colors: [{ hex: 'red"/><x', family: 'red' }] })).under[0]).toEqual(expect.objectContaining({ fill: '#8E9096' }));
  });
});

describe('garmentSvg', () => {
  it('is a standalone SVG with the body clip, sized as asked', () => {
    const svg = garmentSvg(piece({ pattern: 'knit' }), 64);
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="64" height="64">')).toBe(true);
    expect(svg.endsWith('</svg>')).toBe(true);
    expect(svg).toContain('<clipPath id="body">');
    expect(svg).toContain('<g clip-path="url(#body)"><line ');
    expect(svg).toContain('stroke-width="0.7"');
    expect(svg).not.toContain('undefined');
  });

  it('leaves out the pattern group for solid garments and writes buttons as circles', () => {
    const svg = garmentSvg(piece({ category: 'shirt' }));
    expect(svg).not.toContain('clip-path=');
    expect(svg.match(/<circle /g)?.length).toBe(SILHOUETTES.shirt.buttons?.length);
  });

  it('never lets garment data break out of an attribute', () => {
    const svg = garmentSvg(piece({ colors: [{ hex: '#000000', family: 'black' }, { hex: '"><script>', family: 'red' }], pattern: 'striped' }));
    expect(svg).not.toContain('<script');
  });
});
