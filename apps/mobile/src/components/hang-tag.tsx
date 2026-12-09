import { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useTheme } from '@/lib/theme';

import { Txt } from './ui/text';

export interface TagRow {
  label: string;
  value: string;
  emphasis?: boolean;
}

interface Props {
  brand: string;
  size: string;
  rows: TagRow[];
}

const KRAFT = '#D8C39B';
const INK = '#221B10';
const CUT = 22;

/**
 * The signature element: every garment's facts printed on a kraft hang tag, with its punched
 * hole and string. The one decorated thing in an otherwise quiet interface.
 */
export function HangTag({ brand, size, rows }: Props) {
  const { colors } = useTheme();
  const [box, setBox] = useState({ w: 0, h: 0 });
  const onLayout = (e: LayoutChangeEvent) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });
  const { w, h } = box;
  const outline = `M${CUT} 0 L${w - CUT} 0 L${w} ${CUT} L${w} ${h - 10} Q${w} ${h} ${w - 10} ${h} L10 ${h} Q0 ${h} 0 ${h - 10} L0 ${CUT} Z`;

  return (
    <View style={styles.wrap}>
      <Svg width={60} height={34} viewBox="0 0 60 34" style={styles.string}>
        <Path d="M30 34 C 26 22, 40 14, 30 0" stroke={colors.textMuted} strokeWidth={1.6} fill="none" />
      </Svg>
      <View onLayout={onLayout} style={styles.tag} accessible accessibilityLabel={`${brand}, ${size}. ${rows.map((r) => `${r.label}: ${r.value}`).join('. ')}`}>
        {w > 0 ? (
          <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
            <Path d={outline} fill={KRAFT} />
            <Circle cx={w / 2} cy={20} r={7} fill={colors.bg} />
            <Circle cx={w / 2} cy={20} r={9.5} fill="none" stroke="#B9A57E" strokeWidth={2} />
          </Svg>
        ) : null}
        <View style={styles.head}>
          <Txt variant="heading" numberOfLines={1} style={{ color: INK, flex: 1 }}>
            {brand}
          </Txt>
          <Txt variant="title" style={{ color: INK }}>
            {size}
          </Txt>
        </View>
        <View style={[styles.rule, { borderColor: 'rgba(34,27,16,0.35)' }]} />
        {rows.map((r) => (
          <View key={r.label} style={styles.row}>
            <Txt variant="label" style={{ color: 'rgba(34,27,16,0.7)' }}>
              {r.label}
            </Txt>
            <Txt variant={r.emphasis ? 'bodyStrong' : 'label'} style={{ color: INK }}>
              {r.value}
            </Txt>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center' },
  string: { marginBottom: -14, zIndex: 1 },
  tag: { width: '100%', paddingTop: 40, paddingHorizontal: 20, paddingBottom: 18, gap: 8 },
  head: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  rule: { borderTopWidth: 1, borderStyle: 'dashed', marginVertical: 2 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
});
