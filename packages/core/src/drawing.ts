import { luminance, shade } from './colors';
import { SILHOUETTE_OF, SILHOUETTES } from './silhouettes';
import type { Garment } from './types';

/**
 * A garment without a photo, drawn from its own attributes on a 100×100 canvas: the shapes
 * the app paints with react-native-svg and the home-screen widget gets as an SVG string.
 */
export type DrawingShape =
  | {
      type: 'path';
      d: string;
      fill: string;
      stroke?: string;
      strokeWidth?: number;
      strokeDasharray?: string;
      strokeLinecap?: 'round';
      strokeLinejoin?: 'round';
    }
  | { type: 'rect'; x: number; y: number; width: number; height: number; rx?: number; fill: string; opacity?: number }
  | { type: 'circle'; cx: number; cy: number; r: number; fill: string; opacity?: number }
  | { type: 'line'; x1: number; y1: number; x2: number; y2: number; stroke: string; strokeWidth: number; opacity?: number };

export interface GarmentDrawing {
  /** The garment's outline: `pattern` is clipped to it. */
  clip: string;
  /** Painted first: the hood of a hoodie, then the body. */
  under: DrawingShape[];
  /** Stripes, checks, denim twill… inside the body. */
  pattern: DrawingShape[];
  /** Painted last: collars and soles, seams, buttons. */
  over: DrawingShape[];
}

const FALLBACK = '#8E9096';
const HEX = /^#[0-9a-f]{6}$/i;

const times = <T>(n: number, f: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => f(i));

export function garmentDrawing(garment: Pick<Garment, 'category' | 'colors' | 'pattern'>): GarmentDrawing {
  const kind = SILHOUETTE_OF[garment.category] ?? 'tee';
  const shape = SILHOUETTES[kind];
  const first = garment.colors[0]?.hex;
  const base = first && HEX.test(first) ? first : FALLBACK;
  const light = luminance(base) > 0.45;
  const given = garment.colors[1]?.hex;
  const second = given && HEX.test(given) ? given : shade(base, luminance(base) > 0.5 ? -0.45 : 0.55);
  const outline = shade(base, light ? -0.32 : 0.3);
  const detail = shade(base, light ? -0.2 : 0.22);
  // Sneaker soles are white-ish, boot soles dark; everything else uses a deeper tone of the garment.
  const extraFill = kind === 'sneaker' ? '#EDEBE6' : kind === 'boot' || kind === 'loafer' ? '#2A2420' : shade(base, light ? -0.08 : 0.08);
  const stitch = garment.pattern === 'denim' ? '#D6A55A' : detail;
  const panel = { stroke: outline, strokeWidth: 1.2, strokeLinejoin: 'round' } as const;

  const under: DrawingShape[] = [];
  if (kind === 'hoodie' && shape.extra) under.push({ type: 'path', d: shape.extra, fill: shade(base, light ? -0.06 : 0.06), ...panel });
  under.push({ type: 'path', d: shape.body, fill: base, ...panel });

  let pattern: DrawingShape[] = [];
  switch (garment.pattern) {
    case 'striped':
      pattern = times(13, (i) => ({ type: 'rect', x: 0, y: i * 8 + 2, width: 100, height: 3.2, fill: second, opacity: 0.9 }));
      break;
    case 'checked':
      pattern = [
        ...times(9, (i): DrawingShape => ({ type: 'rect', x: 0, y: i * 12, width: 100, height: 5, fill: second, opacity: 0.45 })),
        ...times(9, (i): DrawingShape => ({ type: 'rect', x: i * 12, y: 0, width: 5, height: 100, fill: second, opacity: 0.45 })),
      ];
      break;
    case 'denim':
      pattern = times(26, (i) => ({ type: 'line', x1: i * 6 - 40, y1: 0, x2: i * 6, y2: 100, stroke: shade(base, 0.12), strokeWidth: 0.6, opacity: 0.5 }));
      break;
    case 'knit':
      pattern = times(20, (i) => ({ type: 'line', x1: i * 5 + 2, y1: 0, x2: i * 5 + 2, y2: 100, stroke: detail, strokeWidth: 0.7, opacity: 0.45 }));
      break;
    case 'printed': {
      const skirt = kind === 'skirt';
      pattern = [
        { type: 'circle', cx: 50, cy: skirt ? 50 : 42, r: 9, fill: second },
        { type: 'rect', x: 38, y: skirt ? 63 : 55, width: 24, height: 3, rx: 1.5, fill: second },
      ];
      if (skirt) pattern.push({ type: 'circle', cx: 30, cy: 72, r: 3, fill: second }, { type: 'circle', cx: 68, cy: 66, r: 4, fill: second });
      break;
    }
    default:
      break;
  }

  const over: DrawingShape[] = [];
  if (shape.extra && kind !== 'hoodie') over.push({ type: 'path', d: shape.extra, fill: extraFill, ...panel });
  for (const d of shape.details) {
    over.push({
      type: 'path',
      d,
      fill: 'none',
      stroke: garment.pattern === 'denim' && kind === 'pants' ? stitch : detail,
      strokeWidth: 1,
      strokeDasharray: garment.pattern === 'denim' ? '2 1.6' : undefined,
      strokeLinecap: 'round',
    });
  }
  for (const [cx, cy] of shape.buttons ?? []) over.push({ type: 'circle', cx, cy, r: 1.4, fill: outline });

  return { clip: shape.body, under, pattern, over };
}

const ATTRIBUTE: Record<string, string> = {
  strokeWidth: 'stroke-width',
  strokeDasharray: 'stroke-dasharray',
  strokeLinecap: 'stroke-linecap',
  strokeLinejoin: 'stroke-linejoin',
};

const escape = (v: string) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function element({ type, ...attrs }: DrawingShape): string {
  const list = Object.entries(attrs)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => ` ${ATTRIBUTE[k] ?? k}="${escape(String(v))}"`)
    .join('');
  return `<${type}${list}/>`;
}

/** The same drawing as a standalone SVG document (for the home-screen widget). */
export function garmentSvg(garment: Pick<Garment, 'category' | 'colors' | 'pattern'>, size = 100): string {
  const { clip, under, pattern, over } = garmentDrawing(garment);
  const clipped = pattern.length ? `<g clip-path="url(#body)">${pattern.map(element).join('')}</g>` : '';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}">` +
    `<defs><clipPath id="body"><path d="${escape(clip)}"/></clipPath></defs>` +
    under.map(element).join('') +
    clipped +
    over.map(element).join('') +
    '</svg>'
  );
}
