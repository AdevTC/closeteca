import { garmentDrawing, type DrawingShape, type Garment } from '@closeteca/core';
import { Image } from 'expo-image';
import { memo, useId } from 'react';
import { Image as PlainImage, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Line, Path, Rect } from 'react-native-svg';

interface Props {
  garment: Pick<Garment, 'category' | 'colors' | 'pattern' | 'imageUri' | 'name'>;
  size?: number;
  style?: StyleProp<ViewStyle>;
  /**
   * For views that get turned into a picture (react-native-view-shot). On Android expo-image may keep
   * a photo in GPU memory, which that picture can't paint; React Native's own image can.
   */
  capturable?: boolean;
}

function Shape({ shape }: { shape: DrawingShape }) {
  switch (shape.type) {
    case 'path': {
      const { type: _, ...props } = shape;
      return <Path {...props} />;
    }
    case 'rect': {
      const { type: _, ...props } = shape;
      return <Rect {...props} />;
    }
    case 'circle': {
      const { type: _, ...props } = shape;
      return <Circle {...props} />;
    }
    case 'line': {
      const { type: _, ...props } = shape;
      return <Line {...props} />;
    }
  }
}

/**
 * A garment, drawn. Real scans show their transparent cut-out; the demo closet and anything
 * without a photo is illustrated from its own attributes (`garmentDrawing`, shared with the
 * home-screen widget) so the closet never looks broken.
 */
export const GarmentArt = memo(function GarmentArt({ garment, size = 120, style, capturable }: Props) {
  const clipId = useId().replace(/:/g, '');
  if (garment.imageUri) {
    return (
      <View style={[{ width: size, height: size }, style]}>
        {capturable ? (
          <PlainImage source={{ uri: garment.imageUri }} style={{ width: size, height: size }} resizeMode="contain" accessibilityLabel={garment.name} />
        ) : (
          <Image source={{ uri: garment.imageUri }} style={{ width: size, height: size }} contentFit="contain" accessibilityLabel={garment.name} transition={200} />
        )}
      </View>
    );
  }

  const drawing = garmentDrawing(garment);
  return (
    <View style={[{ width: size, height: size }, style]} accessible accessibilityLabel={garment.name}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs>
          <ClipPath id={`c${clipId}`}>
            <Path d={drawing.clip} />
          </ClipPath>
        </Defs>
        {drawing.under.map((s, i) => (
          <Shape key={`u${i}`} shape={s} />
        ))}
        {drawing.pattern.length ? (
          <G clipPath={`url(#c${clipId})`}>
            {drawing.pattern.map((s, i) => (
              <Shape key={i} shape={s} />
            ))}
          </G>
        ) : null}
        {drawing.over.map((s, i) => (
          <Shape key={`o${i}`} shape={s} />
        ))}
      </Svg>
    </View>
  );
});
