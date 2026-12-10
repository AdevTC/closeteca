// POST { path, width, height, locale } → { garments: DetectedGarment[] }
//
// One photo with several garments in, one catalogued item per garment out:
//   1. Claude (vision + structured outputs) finds every garment, describes it in the closet's
//      vocabulary and returns a tight pixel box for each.
//   2. SAM 3 on fal (optional, FAL_KEY) segments each box; we turn the mask into a transparent
//      cut-out. Without fal, the garment is cropped to its box instead. Each transparent cut-out
//      also gets a colour signature (_shared/signature.ts) so the app can tell a garment you
//      already have. Step 1's vocabulary and step 2 live in _shared/garments.ts, which
//      import-garment shares.
//   3. The original photo is deleted whatever happens: only the cut-outs are kept.

import { z } from 'npm:zod@4.6.7';

import { anthropic, betaZodOutputFormat, FALLBACK_BETA, MODEL, recordUsage, withinQuota } from '../_shared/claude.ts';
import { base64, BoxSchema, clampBox, cutAndStore, GarmentFields, Image, tidy, type Box, type Described, type DetectedGarment } from '../_shared/garments.ts';
import { adminClient, callerOf, corsHeaders, fail, json } from '../_shared/http.ts';
import { LANGUAGE, requestLocale, type Locale } from '../_shared/locale.ts';

const MAX_GARMENTS = 12;

const Input = z.object({
  path: z.string().min(3).max(200),
  width: z.number().int().min(64).max(2576),
  height: z.number().int().min(64).max(2576),
  locale: z.unknown().optional().transform(requestLocale),
});

const ScanOutput = z.object({ garments: z.array(z.object({ ...GarmentFields, box: BoxSchema })) });
type Detected = Described & { box: Box };

const SYSTEM = `You catalogue clothes for a personal wardrobe app.
The user photographed one or more of their own garments, usually laid flat on a bed or held on a hanger.
List every separate garment, pair of shoes, bag or cap that is fully or mostly visible. A pair of shoes is one item.
Ignore bedding, furniture, hangers and anything cut off so much that it can't be identified.
If someone is wearing clothes in the photo, catalogue the clothes and nothing about the person.
Use the closed vocabularies in the schema. When unsure between two categories, pick the one a shop would file it under.`;

/** Claude → clean, bounded detections. Returns 'refused' if the whole fallback chain declined. */
async function detect(image: Uint8Array, width: number, height: number, locale: Locale): Promise<Detected[] | 'refused'> {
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
          { type: 'text', text: `The image is ${width}×${height} px. Write names and materials in ${LANGUAGE[locale]}.` },
        ],
      },
    ],
  });
  if (response.stop_reason === 'refusal') return 'refused';
  const parsed = response.parsed_output;
  if (!parsed) throw new Error(`Unparseable scan output (stop_reason: ${response.stop_reason})`);

  return parsed.garments
    .flatMap(({ box, ...g }) => {
      const bounded = clampBox(box, width, height);
      return bounded ? [{ ...tidy(g), box: bounded }] : [];
    })
    .slice(0, MAX_GARMENTS);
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
      garments.push({ ...g, ...(await cutAndStore(admin, user.id, photo, signed.data?.signedUrl ?? null, box)) });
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
