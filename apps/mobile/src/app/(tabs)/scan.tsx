import { demoCloset, FREE_GARMENT_LIMIT, garmentRoom, ROOM_WARNING } from '@closeteca/core';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { GarmentArt } from '@/components/garment-art';
import { Card } from '@/components/ui/bits';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Screen, Section } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { localToday } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import type { IconName } from '@/lib/icons';
import { useSampleMode, useCloset } from '@/lib/store';
import { prepareSubjectCutout } from '@/lib/subject-cutout';
import { useTheme } from '@/lib/theme';

const SAMPLE = demoCloset(localToday());
const ON_THE_BED = ['Camiseta rayas bretonas', 'Vaqueros rectos índigo', 'Polo piqué marino', 'Zapatillas blancas']
  .map((name) => SAMPLE.find((g) => g.name === name))
  .filter((g) => !!g);

/** A bed with clothes on it, framed by the scanner: the whole promise in one picture. */
function ScanIllustration({ width }: { width: number }) {
  const { colors, radii } = useTheme();
  const h = width * 0.72;
  const spots = [
    { left: 0.06, top: 0.08, size: 0.36, rotate: '-8deg' },
    { left: 0.36, top: 0.18, size: 0.4, rotate: '4deg' },
    { left: 0.68, top: 0.06, size: 0.3, rotate: '10deg' },
    { left: 0.66, top: 0.56, size: 0.3, rotate: '-4deg' },
  ];
  const corner = (style: object) => <View style={[styles.corner, { borderColor: colors.accent }, style]} />;
  return (
    <View style={{ width, height: h, borderRadius: radii.sheet, backgroundColor: colors.garmentStage, overflow: 'hidden' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {ON_THE_BED.map((g, i) => {
        const s = spots[i]!;
        return (
          <View key={g.id} style={{ position: 'absolute', left: s.left * width, top: s.top * h, transform: [{ rotate: s.rotate }] }}>
            <GarmentArt garment={g} size={s.size * width} />
          </View>
        );
      })}
      {corner({ top: 14, left: 14, borderRightWidth: 0, borderBottomWidth: 0 })}
      {corner({ top: 14, right: 14, borderLeftWidth: 0, borderBottomWidth: 0 })}
      {corner({ bottom: 14, left: 14, borderRightWidth: 0, borderTopWidth: 0 })}
      {corner({ bottom: 14, right: 14, borderLeftWidth: 0, borderTopWidth: 0 })}
    </View>
  );
}

export default function ScanScreen() {
  const { t } = useI18n();
  const sample = useSampleMode();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const contentWidth = Math.min(width, 560) - 40;
  const room = useCloset((s) => garmentRoom(s.profile, s.garments.length));
  const full = room === 0;

  // Android: have the on-device cut-out model ready before the photo is taken.
  useEffect(prepareSubjectCutout, []);

  const pickFromLibrary = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9, exif: false });
    if (!result.canceled && result.assets[0]) router.push({ pathname: '/scan-review', params: { uri: result.assets[0].uri } });
  };

  const tips: Array<[IconName, string]> = [
    ['layers', t('scan.tipSpread')],
    ['light', t('scan.tipLight')],
    ['closet', t('scan.tipBackground')],
    ['ruler', t('scan.tipShoes')],
  ];

  return (
    <Screen>
      <View style={{ gap: 12 }}>
        <Txt variant="display" accessibilityRole="header">
          {t('scan.headline')}
        </Txt>
        <Txt color="textMuted">{t('scan.body')}</Txt>
      </View>

      <ScanIllustration width={contentWidth} />

      {full ? (
        <Card tone="brass">
          <Txt variant="subheading">{t('scan.closetFull')}</Txt>
          <Txt>{t('scan.closetFullBody', { max: FREE_GARMENT_LIMIT })}</Txt>
        </Card>
      ) : null}

      <View style={{ gap: 10 }}>
        <Button label={t('scan.takePhoto')} icon="camera" size="lg" disabled={full} onPress={() => router.push('/camera')} />
        <Button label={t('scan.fromGallery')} icon="gallery" variant="secondary" size="lg" disabled={full} onPress={() => void pickFromLibrary()} />
        <Button label={t('scan.fromLink')} icon="link" variant="ghost" size="lg" disabled={full} onPress={() => router.push('/import-link')} />
        {room !== null && room > 0 && room <= ROOM_WARNING ? (
          <Txt variant="caption" align="center">
            {t('scan.roomLeft', { count: room })}
          </Txt>
        ) : null}
      </View>

      {sample ? (
        <Card tone="brass">
          <View style={styles.tip}>
            <Icon name="bolt" size={18} color={colors.brass} />
            <Txt variant="label" style={{ flex: 1 }}>
              {t('scan.demoNotice')}
            </Txt>
          </View>
        </Card>
      ) : null}

      <Section title={t('scan.tipsTitle')}>
        {tips.map(([icon, text]) => (
          <View key={text} style={styles.tip}>
            <Icon name={icon} size={20} color={colors.brass} />
            <Txt style={{ flex: 1 }}>{text}</Txt>
          </View>
        ))}
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  corner: { position: 'absolute', width: 28, height: 28, borderWidth: 3, borderRadius: 6 },
  tip: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
