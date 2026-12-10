import { formatSize, isWearable, type Garment } from '@closeteca/core';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/lib/theme';

import { GarmentArt } from './garment-art';
import { StatusPill } from './ui/bits';
import { Icon } from './ui/icon';
import { Txt } from './ui/text';

interface Props {
  garment: Garment;
  width: number;
  /** Overrides navigation to the detail page. */
  onPress?: () => void;
  subtitle?: string;
  showStatus?: boolean;
  selected?: boolean;
}

export function GarmentTile({ garment, width, onPress, subtitle, showStatus = true, selected }: Props) {
  const { colors, radii } = useTheme();
  const meta = subtitle ?? [garment.brand, formatSize(garment.size)].filter(Boolean).join(', ');
  const unavailable = !isWearable(garment);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[garment.name, meta].filter(Boolean).join('. ')}
      onPress={onPress ?? (() => router.push({ pathname: '/garment/[id]', params: { id: garment.id } }))}
      style={({ pressed }) => [{ width, opacity: pressed ? 0.8 : 1 }]}>
      <View
        style={[
          styles.stage,
          {
            width,
            height: width * 1.12,
            borderRadius: radii.tile,
            backgroundColor: colors.garmentStage,
            borderColor: selected ? colors.accent : 'transparent',
          },
        ]}>
        <GarmentArt garment={garment} size={width * 0.78} style={{ opacity: unavailable && showStatus ? 0.55 : 1 }} />
        {showStatus && garment.status !== 'available' ? (
          <View style={styles.status}>
            <StatusPill status={garment.status} compact />
          </View>
        ) : null}
        {garment.favorite ? (
          <View style={styles.fav}>
            <Icon name="heartFill" size={14} color={colors.accent} />
          </View>
        ) : null}
      </View>
      <Txt variant="label" numberOfLines={1} style={{ marginTop: 8 }}>
        {garment.name}
      </Txt>
      {meta ? (
        <Txt variant="caption" numberOfLines={1}>
          {meta}
        </Txt>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stage: { alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  status: { position: 'absolute', top: 8, left: 8 },
  fav: { position: 'absolute', top: 10, right: 10 },
});
