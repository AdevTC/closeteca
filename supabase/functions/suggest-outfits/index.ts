// POST { prompt, occasion, weather?, garments, locale } → { garmentIds, note }
//
// The AI stylist. Claude picks one complete look from the user's own clothes for a free-text
// plan ("boda de día en el campo, 24 °C") and explains it in one or two sentences. It only ever
// sees a compact description of each garment (no photos, prices or friends), and its answer is
// checked against the ids it was given: it can't invent a garment or pick one in the wash.

import { z } from 'npm:zod@4.6.7';

import { anthropic, betaZodOutputFormat, FALLBACK_BETA, MODEL, recordUsage, withinQuota } from '../_shared/claude.ts';
import { adminClient, callerOf, corsHeaders, fail, json } from '../_shared/http.ts';
import { LANGUAGE, requestLocale } from '../_shared/locale.ts';
import { CATEGORY_IDS, OCCASIONS, PATTERNS, SEASONS, STATUSES, STYLES, WEARABLE_STATUSES, type CategoryId } from '../_shared/vocab.ts';

const Garment = z.object({
  id: z.string().max(64),
  name: z.string().max(80),
  category: z.enum(CATEGORY_IDS),
  colors: z.array(z.string().max(16)).max(4),
  pattern: z.enum(PATTERNS),
  formality: z.number(),
  styles: z.array(z.enum(STYLES)).max(8),
  status: z.enum(STATUSES),
  seasons: z.array(z.enum(SEASONS)).max(4),
});

const Input = z.object({
  prompt: z.string().trim().min(2).max(300),
  occasion: z.enum(OCCASIONS).default('everyday'),
  weather: z
    .object({ tempMax: z.number(), tempMin: z.number(), precipitation: z.number(), condition: z.string().max(16) })
    .partial()
    .nullish(),
  garments: z.array(Garment).min(2).max(600),
  locale: z.unknown().optional().transform(requestLocale),
});

const Look = z.object({
  garmentIds: z.array(z.string()).describe('The ids of the pieces in the look: one top or one-piece, bottoms unless it is a one-piece, shoes, and outerwear only if the weather or occasion needs it.'),
  note: z.string().describe('One or two short sentences to the user, in the requested language, saying why this works for their plan. Warm, specific, no emoji.'),
});

const SYSTEM = `You are the stylist inside a wardrobe app. You dress the user only with clothes they own, listed by id.
Build exactly one complete, wearable look for the plan they describe. Respect the weather if given.
Prefer pieces whose formality and style fit the occasion, colours that work together, and nothing that clashes in pattern.
Only use ids from the list. Never pick an item whose status is not "available" or "worn".`;

const SLOT: Record<CategoryId, 'top' | 'bottom' | 'onepiece' | 'outer' | 'shoes' | 'accessory'> = {
  tshirt: 'top', polo: 'top', shirt: 'top', sweater: 'top', hoodie: 'top',
  jacket: 'outer', coat: 'outer',
  jeans: 'bottom', trousers: 'bottom', shorts: 'bottom', skirt: 'bottom',
  dress: 'onepiece',
  sneakers: 'shoes', boots: 'shoes', dress_shoes: 'shoes', sandals: 'shoes',
  cap: 'accessory', bag: 'accessory', accessory: 'accessory',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return fail('bad_request', 405);

  const user = await callerOf(req);
  if (!user) return fail('unauthorized', 401);
  const input = Input.safeParse(await req.json().catch(() => null));
  if (!input.success) return fail('bad_request', 400);
  const { prompt, occasion, weather, garments, locale } = input.data;

  const admin = adminClient();
  if (!(await withinQuota(admin, user.id, 'stylist'))) return fail('quota_exceeded', 402);

  const wearable = garments.filter((g) => (WEARABLE_STATUSES as readonly string[]).includes(g.status));
  const byId = new Map(wearable.map((g) => [g.id, g]));
  const closet = wearable.map(({ status: _status, ...g }) => g);
  const weatherLine = weather?.tempMax !== undefined ? `Weather: ${weather.tempMin ?? '?'}–${weather.tempMax} °C, ${weather.condition ?? 'unknown'}, ${weather.precipitation ?? 0} mm rain.` : 'Weather: unknown.';

  try {
    const response = await anthropic().beta.messages.parse({
      model: MODEL,
      max_tokens: 8000,
      betas: [FALLBACK_BETA],
      fallbacks: 'default',
      output_config: { effort: 'low', format: betaZodOutputFormat(Look) },
      system: SYSTEM,
      messages: [
        {
          role: 'user',
          content: `Plan: ${prompt}\nOccasion: ${occasion}\n${weatherLine}\nAnswer in ${LANGUAGE[locale]}.\n\nCloset (JSON):\n${JSON.stringify(closet)}`,
        },
      ],
    });
    if (response.stop_reason === 'refusal') return fail('refused', 422);
    const look = response.parsed_output;
    if (!look) return fail('ai_unavailable', 502);

    // Keep only real, wearable ids, at most one per slot (accessories excepted).
    const seen = new Set<string>();
    const ids = look.garmentIds.filter((id) => {
      const g = byId.get(id);
      if (!g) return false;
      const slot = SLOT[g.category];
      if (slot !== 'accessory' && seen.has(slot)) return false;
      seen.add(slot);
      return true;
    });
    const complete = seen.has('shoes') && (seen.has('onepiece') || (seen.has('top') && seen.has('bottom')));
    if (!complete) return fail('ai_unavailable', 502);

    await recordUsage(admin, user.id, 'stylist');
    return json({ garmentIds: ids, note: look.note.trim() });
  } catch (error) {
    console.error('suggest-outfits failed', error);
    return fail('ai_unavailable', 502);
  }
});
