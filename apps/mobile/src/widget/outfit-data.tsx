import { garmentSvg, lookForDay, palettes, slotOf, syntheticForecast, type Garment, type Slot, type ThemeName } from '@closeteca/core';
import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import type { WidgetInfo, WidgetRepresentation } from 'react-native-android-widget';

import { localToday, weekdayAndDay } from '@/lib/format';
import { i18n, i18nLanguage, resolveLocale } from '@/lib/i18n';
import { useCloset } from '@/lib/store';
import { loadForecast } from '@/lib/use-forecast';

import { OutfitWidget, type WidgetPiece } from './outfit-widget';

/** The widget's name in app.json: Android knows it by this. */
export const OUTFIT_WIDGET = 'Outfit';

// Read left to right like the outfit on the Today screen reads top to bottom.
const SLOT_ORDER: Slot[] = ['outer', 'top', 'onepiece', 'bottom', 'shoes', 'accessory'];
const MAX_PIECES = 5;
// Cut-outs are copied small to the phone: the widget runs when the app isn't open, and may be offline.
const CUTOUT_PX = 256;

/** The widget can run before the app has ever opened in this process: wait for the saved closet. */
function closetLoaded(): Promise<void> {
  if (useCloset.persist.hasHydrated()) return Promise.resolve();
  return new Promise((resolve) => {
    const off = useCloset.persist.onFinishHydration(() => {
      off();
      resolve();
    });
  });
}

const cutoutFolder = () => new Directory(Paths.document, 'widget-cutouts');

function shortHash(text: string): string {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (Math.imul(h, 31) + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

/** A small copy of the garment's photo cut-out on the phone, made once per photo. */
async function cutout(g: Garment): Promise<string | undefined> {
  if (!g.imageUri) return undefined;
  const folder = cutoutFolder();
  // The storage path stays the same while the signed URL around it is renewed.
  const file = new File(folder, `${g.id}-${shortHash(g.imagePath ?? g.imageUri.split('?')[0]!)}.png`);
  if (file.exists) return file.uri;
  let download: File | null = null;
  try {
    folder.create({ intermediates: true, idempotent: true });
    let source = g.imageUri;
    if (/^https?:/i.test(source)) {
      download = new File(Paths.cache, `widget-${g.id}`);
      if (download.exists) download.delete();
      source = (await File.downloadFileAsync(source, download)).uri;
    }
    const image = await ImageManipulator.manipulate(source).resize({ width: CUTOUT_PX }).renderAsync();
    const saved = await image.saveAsync({ format: SaveFormat.PNG });
    new File(saved.uri).move(file);
    // Older copies of this garment's photo.
    for (const old of folder.list()) if (old.name.startsWith(`${g.id}-`) && old.name !== file.name) old.delete();
    return file.uri;
  } catch (e) {
    console.warn('[widget] cut-out failed', e);
    return undefined;
  } finally {
    if (download?.exists) download.delete();
  }
}

/** Copies of garments that are no longer in the closet. */
function dropOldCutouts(garments: Garment[]): void {
  const folder = cutoutFolder();
  if (!folder.exists) return;
  const ids = new Set(garments.map((g) => g.id));
  for (const entry of folder.list()) if (!ids.has(entry.name.split('-')[0]!)) entry.delete();
}

const bySlot = (a: Garment, b: Garment) => SLOT_ORDER.indexOf(slotOf(a.category)) - SLOT_ORDER.indexOf(slotOf(b.category));

/** Today's outfit as the widget shows it, in the app's theme (or both, when it follows the phone). */
export async function outfitWidget(info: Pick<WidgetInfo, 'width' | 'height'> & Partial<Pick<WidgetInfo, 'screenInfo'>>): Promise<WidgetRepresentation> {
  await closetLoaded();
  const s = useCloset.getState();
  const locale = resolveLocale(s.settings.language);
  const t = i18n.getFixedT(i18nLanguage(locale));
  const now = new Date();
  const today = localToday(now);

  const live = await loadForecast().catch(() => null);
  const weather = (live ?? syntheticForecast(today)).find((w) => w.date === today);
  const look = lookForDay({
    date: today,
    garments: s.garments,
    wearLogs: s.wearLogs,
    plan: s.plan,
    pins: s.dayPins,
    shuffledOn: s.shuffledOn,
    seed: s.todaySeed,
    weather,
  });

  const byId = new Map(s.garments.map((g) => [g.id, g]));
  const garments = (look?.garmentIds ?? [])
    .map((id) => byId.get(id))
    .filter((g): g is Garment => !!g)
    .sort(bySlot)
    .slice(0, MAX_PIECES);
  const pieces: WidgetPiece[] = await Promise.all(
    garments.map(async (g) => {
      const image = await cutout(g);
      return image ? { id: g.id, name: g.name, image } : { id: g.id, name: g.name, svg: garmentSvg(g) };
    }),
  );
  dropOldCutouts(s.garments);

  const title = t(look?.worn ? 'today.wornTitle' : 'today.outfitTitle');
  const empty = t(s.garments.length ? 'today.noOutfit' : 'today.emptyCloset');
  const day = weekdayAndDay(locale, now);
  const props = {
    day,
    title,
    // Only a real forecast: offline, the outfit still follows the season, but we don't invent degrees.
    weather: live && weather ? t('widget.range', { min: Math.round(weather.tempMin), max: Math.round(weather.tempMax) }) : undefined,
    pieces,
    empty,
    label: pieces.length ? t('widget.label', { day, title, pieces: pieces.map((p) => p.name).join(', ') }) : `${day}. ${empty}`,
    width: info.width,
    height: info.height,
    fontScale: info.screenInfo?.fontScale,
  };
  const draw = (theme: ThemeName) => <OutfitWidget {...props} colors={palettes[theme]} />;
  const pref = s.settings.theme;
  return pref === 'system' ? { light: draw('light'), dark: draw('dark') } : draw(pref);
}
