import { slotOf, type Garment } from '@closeteca/core';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ZoomIn } from 'react-native-reanimated';

import { useTheme } from '@/lib/theme';

import { GarmentArt } from './garment-art';

interface Props {
  garments: Garment[];
  width: number;
  /** Tapping a piece opens it. Disable for tiny previews. */
  interactive?: boolean;
  stage?: boolean;
  /** Will be turned into a picture: see GarmentArt. */
  capturable?: boolean;
}

interface Placement {
  left: number;
  top: number;
  size: number;
  z: number;
}

/**
 * Lays an outfit out like clothes on a bed: outerwear behind, top, bottom overlapping,
 * shoes at the foot. Positions are fractions of the stage so it scales to any width.
 */
function place(items: Garment[], w: number, h: number): Map<string, Placement> {
  const has = (slot: string) => items.some((g) => slotOf(g.category) === slot);
  const outer = has('outer');
  const out = new Map<string, Placement>();
  for (const g of items) {
    const slot = slotOf(g.category);
    let p: Placement;
    switch (slot) {
      case 'outer':
        p = { left: 0.0, top: 0.0, size: 0.56, z: 1 };
        break;
      case 'top':
        p = { left: outer ? 0.4 : 0.22, top: outer ? 0.04 : 0.0, size: outer ? 0.52 : 0.56, z: 2 };
        break;
      case 'onepiece':
        p = { left: outer ? 0.36 : 0.18, top: 0.02, size: 0.64, z: 2 };
        break;
      case 'bottom':
        p = { left: outer ? 0.3 : 0.22, top: 0.4, size: 0.56, z: 3 };
        break;
      case 'shoes':
        p = { left: 0.6, top: 0.72, size: 0.38, z: 4 };
        break;
      default:
        p = { left: 0.0, top: 0.68, size: 0.28, z: 4 };
    }
    out.set(g.id, { left: p.left * w, top: p.top * h, size: p.size * w, z: p.z });
  }
  return out;
}

export function OutfitFlatlay({ garments, width, interactive = true, stage = true, capturable }: Props) {
  const { colors, radii } = useTheme();
  const height = width * 1.08;
  const placements = place(garments, width, height);
  return (
    <View style={[styles.stage, { width, height, borderRadius: radii.tile, backgroundColor: stage ? colors.garmentStage : 'transparent' }]}>
      {garments.map((g, i) => {
        const p = placements.get(g.id)!;
        return (
          <Animated.View
            key={g.id}
            entering={ZoomIn.delay(i * 60).springify().damping(16)}
            exiting={FadeOut.duration(120)}
            style={{ position: 'absolute', left: p.left, top: p.top, zIndex: p.z }}>
            {interactive ? (
              <Pressable accessibilityRole="button" accessibilityLabel={g.name} onPress={() => router.push({ pathname: '/garment/[id]', params: { id: g.id } })}>
                <GarmentArt garment={g} size={p.size} capturable={capturable} />
              </Pressable>
            ) : (
              // Previews sit inside other buttons (cards): no nested buttons.
              <GarmentArt garment={g} size={p.size} capturable={capturable} />
            )}
          </Animated.View>
        );
      })}
    </View>
  );
}

export function MiniOutfit({ garments, size }: { garments: Garment[]; size: number }) {
  return (
    <Animated.View entering={FadeIn}>
      <OutfitFlatlay garments={garments} width={size} interactive={false} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  stage: { overflow: 'hidden' },
});
