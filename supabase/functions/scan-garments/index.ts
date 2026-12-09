// POST { path, width, height, locale } → { garments: DetectedGarment[] }
//
// One photo with several garments in, one catalogued item per garment out:
//   1. Claude (vision + structured outputs) finds every garment, describes it in the closet's
//      vocabulary and returns a tight pixel box for each.
//   2. SAM 3 on fal (optional, FAL_KEY) segments each box; we turn the mask into a transparent
//      cut-out. Without fal, the garment is cropped to its box instead. Each transparent cut-out
//      also gets a colour signature (_shared/signature.ts) so the app can tell a garment you
//      already have.
//   3. The original photo is deleted whatever happens: only the cut-outs are kept.

import { fal } from 'npm:@fal-ai/client@1.11.0';
// The Deno build: the npm package loads native codecs that the Edge Runtime can't run.
import { Image } from 'https://deno.land/x/imagescript@1.3.0/mod.ts';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.120.0';
import { z } from 'npm:zod@4.6.7';

import { anthropic, betaZodOutputFormat, FALLBACK_BETA, LANGUAGE, MODEL, recordUsage, withinQuota } from '../_shared/claude.ts';
import { adminClient, callerOf, corsHeaders, fail, json } from '../_shared/http.ts';
import { imageSignature } from '../_shared/signature.ts';
import { CATEGORY_IDS, PATTERNS, SEASONS, STYLES } from '../_shared/vocab.ts';

const MAX_GARMENTS = 12;
const CUTOUT_LONG_EDGE = 1024;

const Input = z.object({
  path: z.string().min(3).max(200),
  width: z.number().int().min(64).max(2576),
  height: z.number().int().min(64).max(2576),
  locale: z.enum(['es', 'en']).default('es'),
});

const Detection = z.object({
  name: z.string().describe('Short everyday name in the requested language: garment type plus its most distinctive trait, e.g. "Camisa de cuadros". No brand.'),
  category: z.enum(CATEGORY_IDS),
  colors: z.array(z.string()).describe('1 to 3 dominant fabric colours as #RRGGBB, most dominant first. Sample the fabric itself, not shadows or highlights.'),
  pattern: z.enum(PATTERNS),
  material: z.string().nullable().describe('Main fabric if reasonably clear (cotton, denim, wool, linen, leather, knit, synthetic), else null.'),
  seasons: z.array(z.enum(SEASONS)).describe('Seasons this piece is comfortable in.'),
  formality: z.number().int().describe('1 = sport or lounge, 2 = casual, 3 = smart casual, 4 = business, 5 = black tie.'),
  styles: z.array(z.enum(STYLES)).describe('1 or 2 style families it belongs to.'),
  brand: z.string().nullable().describe('Only if a logo or label is clearly legible in the photo. Never guess.'),
  box: z
    .object({ x_min: z.number(), y_min: z.number(), x_max: z.number(), y_max: z.number() })
    .describe('Tight bounding box around this garment in absolute pixel coordinates of the image.'),
});
const ScanOutput = z.object({ garments: z.array(Detection) });
type Detected = z.infer<typeof Detection>;

/** What the app receives (apps/mobile/src/lib/ai.ts → DetectedGarment). */
interface DetectedGarment extends Omit<Detected, 'box'> {
  cutoutUrl: string | null;
  imagePath: string | null;
  /** Colour and texture signature of the cut-out, for spotting garments you already have. */
  signature: string | null;
}

const SYSTEM = `You catalogue clothes for a personal wardrobe app.
The user photographed one or more of their own garments, usually laid flat on a bed or held on a hanger.
List every separate garment, pair of shoes, bag or cap that is fully or mostly visible. A pair of shoes is one item.
Ignore bedding, furniture, hangers and anything cut off so much that it can't be identified.
If someone is wearing clothes in the photo, catalogue the clothes and nothing about the person.
Use the closed vocabularies in the schema. When unsure between two categories, pick the one a shop would file it under.`;

function hex(value: string): string | null {
  const m = value.trim().match(/^#?([0-9a-f]{6})$/i);
  return m ? `#${m[1]!.toUpperCase()}` : null;
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

/** Claude → clean, bounded detections. Returns 'refused' if the whole fallback chain declined. */
async function detect(image: Uint8Array, width: number, height: number, locale: 'es' | 'en'): Promise<Detected[] | 'refused'> {
  const response = await anthropic().beta.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    betas: [FALLBACK_BETA],
    fallbacks: 'default',
    system: SYSTEM,
    output_config: { format: betaZodOutputFormat(ScanOutput) },
    messages: [
      {
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: base64(image) } },
          { type: 'text', text: `The image is ${width}×${height} px. Write names in ${LANGUAGE[locale]}.` },
        ],
      },
    ],
  });
  if (response.stop_reason === 'refusal') return 'refused';
  const parsed = response.parsed_output;
  if (!parsed) throw new Error(`Unparseable scan output (stop_reason: ${response.stop_reason})`);

  return parsed.garments
    .map((g) => {
      const x_min = clamp(Math.round(Math.min(g.box.x_min, g.box.x_max)), 0, width);
      const x_max = clamp(Math.round(Math.max(g.box.x_min, g.box.x_max)), 0, width);
      const y_min = clamp(Math.round(Math.min(g.box.y_min, g.box.y_max)), 0, height);
      const y_max = clamp(Math.round(Math.max(g.box.y_min, g.box.y_max)), 0, height);
      const colors = [...new Set(g.colors.map(hex).filter((c): c is string => c !== null))].slice(0, 3);
      return {
        ...g,
        name: g.name.trim().slice(0, 80),
        colors: colors.length ? colors : ['#8E9096'],
        formality: clamp(Math.round(g.formality), 1, 5),
        styles: [...new Set(g.styles)].slice(0, 2),
        seasons: [...new Set(g.seasons)],
        brand: g.brand?.trim() || null,
        box: { x_min, y_min, x_max, y_max },
      };
    })
    .filter((g) => g.box.x_max - g.box.x_min >= 24 && g.box.y_max - g.box.y_min >= 24)
    .slice(0, MAX_GARMENTS);
}

function base64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

/** SAM 3 mask for one box, as PNG bytes; null when fal isn't configured or fails. */
async function segment(imageUrl: string, box: Detected['box']): Promise<Uint8Array | null> {
  const key = Deno.env.get('FAL_KEY');
  if (!key) return null;
  fal.config({ credentials: key });
  const result = await fal.subscribe('fal-ai/sam-3/image', {
    input: { image_url: imageUrl, box_prompts: [box], apply_mask: false, output_format: 'png' },
  });
  const url = (result.data as { masks?: Array<{ url: string }> }).masks?.[0]?.url;
  if (!url) return null;
  const res = await fetch(url);
  return res.ok ? new Uint8Array(await res.arrayBuffer()) : null;
}

/**
 * Crops the garment out of the photo. With a mask, everything outside it becomes transparent:
 * a white-on-black mask is read by brightness, a mask that already has transparency by alpha.
 */
async function cutout(photo: Image, box: Detected['box'], maskBytes: Uint8Array | null): Promise<{ bytes: Uint8Array; type: string; signature: string | null }> {
  const pad = Math.round(Math.max(box.x_max - box.x_min, box.y_max - box.y_min) * 0.04);
  const x = clamp(box.x_min - pad, 0, photo.width - 1);
  const y = clamp(box.y_min - pad, 0, photo.height - 1);
  const w = clamp(box.x_max + pad, x + 1, photo.width) - x;
  const h = clamp(box.y_max + pad, y + 1, photo.height) - y;
  const piece = photo.clone().crop(x, y, w, h);

  if (maskBytes) {
    const mask = (await Image.decode(maskBytes)) as Image;
    if (mask.width !== photo.width || mask.height !== photo.height) mask.resize(photo.width, photo.height);
    mask.crop(x, y, w, h);
    const m = mask.bitmap;
    let hasAlpha = false;
    for (let i = 3; i < m.length; i += 4) {
      if (m[i]! < 250) {
        hasAlpha = true;
        break;
      }
    }
    const p = piece.bitmap;
    for (let i = 0; i < p.length; i += 4) {
      p[i + 3] = hasAlpha ? m[i + 3]! : Math.round(m[i]! * 0.299 + m[i + 1]! * 0.587 + m[i + 2]! * 0.114);
    }
  }

  if (Math.max(piece.width, piece.height) > CUTOUT_LONG_EDGE) {
    if (piece.width >= piece.height) piece.resize(CUTOUT_LONG_EDGE, Image.RESIZE_AUTO);
    else piece.resize(Image.RESIZE_AUTO, CUTOUT_LONG_EDGE);
  }
  // Only a real cut-out describes the garment alone; a box crop would describe the bed too.
  const signature = maskBytes ? imageSignature(piece.bitmap, piece.width, piece.height) : null;
  return maskBytes ? { bytes: await piece.encode(), type: 'image/png', signature } : { bytes: await piece.encodeJPEG(88), type: 'image/jpeg', signature };
}

async function store(admin: SupabaseClient, userId: string, file: { bytes: Uint8Array; type: string }): Promise<{ path: string; url: string } | null> {
  const path = `${userId}/${crypto.randomUUID()}.${file.type === 'image/png' ? 'png' : 'jpg'}`;
  const upload = await admin.storage.from('garments').upload(path, file.bytes, { contentType: file.type });
  if (upload.error) return null;
  const signed = await admin.storage.from('garments').createSignedUrl(path, 60 * 60 * 24 * 365);
  return signed.data ? { path, url: signed.data.signedUrl } : null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return fail('bad_request', 405);

  const user = await callerOf(req);
  if (!user) return fail('unauthorized', 401);
  const input = Input.safeParse(await req.json().catch(() => null));
  if (!input.success) return fail('bad_request', 400);
  const { path, width, height, locale } = input.data;
  // Only your own folder, no traversal.
  if (!path.startsWith(`${user.id}/`) || path.includes('..')) return fail('bad_request', 400);

  const admin = adminClient();
  try {
    if (!(await withinQuota(admin, user.id, 'scan'))) return fail('quota_exceeded', 402);

    const file = await admin.storage.from('scans').download(path);
    if (file.error || !file.data) return fail('bad_request', 404);
    const bytes = new Uint8Array(await file.data.arrayBuffer());

    const detected = await detect(bytes, width, height, locale);
    if (detected === 'refused') return fail('refused', 422);

    const photo = (await Image.decode(bytes)) as Image;
    const signed = await admin.storage.from('scans').createSignedUrl(path, 600);
    const garments: DetectedGarment[] = [];
    for (const { box, ...g } of detected) {
      let stored: { path: string; url: string } | null = null;
      let signature: string | null = null;
      try {
        const mask = signed.data ? await segment(signed.data.signedUrl, box).catch(() => null) : null;
        const cut = await cutout(photo, box, mask);
        signature = cut.signature;
        stored = await store(admin, user.id, cut);
      } catch (error) {
        console.warn('cut-out failed', error);
      }
      garments.push({ ...g, cutoutUrl: stored?.url ?? null, imagePath: stored?.path ?? null, signature });
    }

    await recordUsage(admin, user.id, 'scan', garments.length || 1);
    return json({ garments });
  } catch (error) {
    console.error('scan-garments failed', error);
    return fail('ai_unavailable', 502);
  } finally {
    // Privacy: the original photo (bedroom, maybe a face in a mirror) is never kept.
    await admin.storage.from('scans').remove([path]);
  }
});
