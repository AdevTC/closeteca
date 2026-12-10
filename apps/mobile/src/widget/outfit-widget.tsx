'use no memo';
// The widget library calls this as a plain function to read the tree: no compiler hooks here.

import { fontFamilies, type Palette } from '@closeteca/core';
import { FlexWidget, ImageWidget, SvgWidget, TextWidget, type ColorProp, type ImageWidgetProps } from 'react-native-android-widget';

/** One garment on the widget: its photo cut-out when we have one on the phone, else its drawing. */
export interface WidgetPiece {
  id: string;
  name: string;
  image?: string;
  svg?: string;
}

export interface OutfitWidgetProps {
  /** "Miércoles 10". */
  day: string;
  /** "Tu outfit de hoy" or "Hoy llevas". */
  title: string;
  /** "6–13°", when there's a forecast. */
  weather?: string;
  pieces: WidgetPiece[];
  /** Shown instead of the garments when there's no outfit. */
  empty: string;
  /** What a screen reader says for the whole widget. */
  label: string;
  colors: Palette;
  /** The widget's size on the home screen, in dp. */
  width: number;
  height: number;
  /** The phone's text size setting (1 is the default). */
  fontScale?: number;
}

const PAD = 14;
const STAGE_PAD = 8;
const GAP = 6;
const RADIUS = 22;
const STAGE_TOP = 8;
// Line heights of the header at the default text size; they grow with the phone's font size.
const HEADER_LINES = { day: 30, title: 19 };

const c = (color: string) => color as ColorProp;

/**
 * Rows of garments that make each one as big as the stage allows: one row on a 4×2 widget,
 * two on a taller one.
 */
export function arrange(count: number, width: number, height: number): { rows: number; columns: number; tile: number } {
  let best = { rows: 1, columns: Math.max(count, 1), tile: 0 };
  for (let rows = 1; rows <= Math.max(count, 1); rows++) {
    const columns = Math.ceil(Math.max(count, 1) / rows);
    const tile = Math.floor(Math.min((width - GAP * (columns - 1)) / columns, (height - GAP * (rows - 1)) / rows));
    if (tile > best.tile) best = { rows, columns, tile };
  }
  return { ...best, tile: Math.max(best.tile, 24) };
}

function Piece({ piece, tile }: { piece: WidgetPiece; tile: number }) {
  return piece.image ? (
    // A file:// cut-out: the native side reads files, the type only lists URLs.
    <ImageWidget image={piece.image as ImageWidgetProps['image']} imageWidth={tile} imageHeight={tile} resizeMode="contain" />
  ) : (
    <SvgWidget svg={piece.svg ?? ''} style={{ width: tile, height: tile }} />
  );
}

/**
 * Today's outfit on the home screen. Android draws it from this tree (no React state, no
 * effects); tapping anywhere opens the app on Today.
 */
export function OutfitWidget({ day, title, weather, pieces, empty, label, colors, width, height, fontScale = 1 }: OutfitWidgetProps) {
  const compact = height < 120;
  const header = Math.ceil((HEADER_LINES.day + (compact ? 0 : HEADER_LINES.title)) * fontScale);
  const stageWidth = width - PAD * 2 - STAGE_PAD * 2;
  const stageHeight = height - PAD * 2 - header - STAGE_TOP - STAGE_PAD * 2;
  const { columns, tile } = arrange(pieces.length, stageWidth, stageHeight);
  const rows = Array.from({ length: Math.ceil(pieces.length / columns) }, (_, i) => pieces.slice(i * columns, (i + 1) * columns));

  return (
    <FlexWidget
      clickAction="OPEN_APP"
      accessibilityLabel={label}
      style={{
        width: 'match_parent',
        height: 'match_parent',
        flexDirection: 'column',
        backgroundColor: c(colors.bg),
        borderRadius: RADIUS,
        padding: PAD,
      }}>
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row' }}>
        <FlexWidget style={{ flexDirection: 'column', flex: 1 }}>
          <TextWidget text={day} maxLines={1} truncate="END" style={{ fontFamily: fontFamilies.display, fontSize: 22, color: c(colors.text) }} />
          {compact ? null : (
            <TextWidget text={title} maxLines={1} truncate="END" style={{ fontFamily: fontFamilies.bodyMedium, fontSize: 13, color: c(colors.textMuted) }} />
          )}
        </FlexWidget>
        {weather ? (
          <TextWidget text={weather} maxLines={1} style={{ fontFamily: fontFamilies.bodySemibold, fontSize: 15, color: c(colors.brass), marginLeft: 8, marginTop: 4 }} />
        ) : null}
      </FlexWidget>
      <FlexWidget
        style={{
          width: 'match_parent',
          height: 'match_parent',
          marginTop: STAGE_TOP,
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          backgroundColor: c(colors.garmentStage),
          borderRadius: RADIUS - PAD / 2,
          padding: STAGE_PAD,
          flexGap: GAP,
        }}>
        {pieces.length ? (
          rows.map((row, i) => (
            <FlexWidget key={i} style={{ flexDirection: 'row', alignItems: 'center', flexGap: GAP }}>
              {row.map((p) => (
                <Piece key={p.id} piece={p} tile={tile} />
              ))}
            </FlexWidget>
          ))
        ) : (
          <TextWidget text={empty} maxLines={3} truncate="END" style={{ fontFamily: fontFamilies.body, fontSize: 13, color: c(colors.textMuted), textAlign: 'center' }} />
        )}
      </FlexWidget>
    </FlexWidget>
  );
}
