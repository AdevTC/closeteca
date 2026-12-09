import { luminance, shade, SILHOUETTE_OF as KIND, SILHOUETTES as SHAPES, type Garment } from '@vaultrobe/core';
import { Image } from 'expo-image';
import { memo, useId } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Line, Path, Rect } from 'react-native-svg';

interface Props {
  garment: Pick<Garment, 'category' | 'colors' | 'pattern' | 'imageUri' | 'name'>;
  size?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * A garment, drawn. Real scans show their transparent cut-out; the demo closet and anything
 * without a photo is illustrated from its own attributes so the closet never looks broken.
 */
export const GarmentArt = memo(function GarmentArt({ garment, size = 120, style }: Props) {
  const clipId = useId().replace(/:/g, '');
  if (garment.imageUri) {
    return (
      <View style={[{ width: size, height: size }, style]}>
        <Image source={{ uri: garment.imageUri }} style={{ width: size, height: size }} contentFit="contain" accessibilityLabel={garment.name} transition={200} />
      </View>
    );
  }

  const kind = KIND[garment.category];
  const shape = SHAPES[kind];
  const base = garment.colors[0]?.hex ?? '#8E9096';
  const second = garment.colors[1]?.hex ?? shade(base, luminance(base) > 0.5 ? -0.45 : 0.55);
  const light = luminance(base) > 0.45;
  const outline = shade(base, light ? -0.32 : 0.3);
  const detail = shade(base, light ? -0.2 : 0.22);
  // Sneaker soles are white-ish, boot soles dark; everything else uses a deeper tone of the garment.
  const extraFill = kind === 'sneaker' ? '#EDEBE6' : kind === 'boot' || kind === 'loafer' ? '#2A2420' : shade(base, light ? -0.08 : 0.08);
  const stitch = garment.pattern === 'denim' ? '#D6A55A' : detail;

  return (
    <View style={[{ width: size, height: size }, style]} accessible accessibilityLabel={garment.name}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs>
          <ClipPath id={`c${clipId}`}>
            <Path d={shape.body} />
          </ClipPath>
        </Defs>
        {kind === 'hoodie' && shape.extra ? <Path d={shape.extra} fill={shade(base, light ? -0.06 : 0.06)} stroke={outline} strokeWidth={1.2} strokeLinejoin="round" /> : null}
        <Path d={shape.body} fill={base} stroke={outline} strokeWidth={1.2} strokeLinejoin="round" />
        <G clipPath={`url(#c${clipId})`}>
          {garment.pattern === 'striped' &&
            Array.from({ length: 13 }, (_, i) => <Rect key={i} x={0} y={i * 8 + 2} width={100} height={3.2} fill={second} opacity={0.9} />)}
          {garment.pattern === 'checked' && (
            <>
              {Array.from({ length: 9 }, (_, i) => <Rect key={`h${i}`} x={0} y={i * 12} width={100} height={5} fill={second} opacity={0.45} />)}
              {Array.from({ length: 9 }, (_, i) => <Rect key={`v${i}`} x={i * 12} y={0} width={5} height={100} fill={second} opacity={0.45} />)}
            </>
          )}
          {garment.pattern === 'denim' &&
            Array.from({ length: 26 }, (_, i) => <Line key={i} x1={i * 6 - 40} y1={0} x2={i * 6} y2={100} stroke={shade(base, 0.12)} strokeWidth={0.6} opacity={0.5} />)}
          {garment.pattern === 'knit' &&
            Array.from({ length: 20 }, (_, i) => <Line key={i} x1={i * 5 + 2} y1={0} x2={i * 5 + 2} y2={100} stroke={detail} strokeWidth={0.7} opacity={0.45} />)}
          {garment.pattern === 'printed' && (
            <>
              <Circle cx={50} cy={kind === 'skirt' ? 50 : 42} r={9} fill={second} />
              <Rect x={38} y={kind === 'skirt' ? 63 : 55} width={24} height={3} rx={1.5} fill={second} />
              <Circle cx={30} cy={72} r={3} fill={second} opacity={kind === 'skirt' ? 1 : 0} />
              <Circle cx={68} cy={66} r={4} fill={second} opacity={kind === 'skirt' ? 1 : 0} />
            </>
          )}
        </G>
        {shape.extra && kind !== 'hoodie' ? <Path d={shape.extra} fill={extraFill} stroke={outline} strokeWidth={1.2} strokeLinejoin="round" /> : null}
        {shape.details.map((d, i) => (
          <Path
            key={i}
            d={d}
            fill="none"
            stroke={garment.pattern === 'denim' && kind === 'pants' ? stitch : detail}
            strokeWidth={1}
            strokeDasharray={garment.pattern === 'denim' ? '2 1.6' : undefined}
            strokeLinecap="round"
          />
        ))}
        {shape.buttons?.map(([cx, cy], i) => <Circle key={i} cx={cx} cy={cy} r={1.4} fill={outline} />)}
      </Svg>
    </View>
  );
});
