import { careFor, normaliseCare, WASH_METHODS, WASH_TEMPS, type Care, type WashMethod } from '@closeteca/core';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Toggle } from '@/components/ui/bits';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { ModalHeader } from '@/components/ui/screen';
import { Segmented } from '@/components/ui/segmented';
import { Txt } from '@/components/ui/text';
import { haptic, toast } from '@/lib/feedback';
import { useI18n } from '@/lib/i18n';
import { goBack } from '@/lib/nav';
import { useCloset, useGarment } from '@/lib/store';
import { useTheme } from '@/lib/theme';

/** How a garment is washed, as its label says. Until someone fills it in, care.ts works it out. */
export default function CareSheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const garment = useGarment(id);
  const { t } = useI18n();
  const { colors, radii } = useTheme();
  const [draft, setDraft] = useState<Care | null>(null);

  if (!garment) return null;
  const { care: current, inferred } = careFor(garment);
  const care = draft ?? current;
  const change = (patch: Partial<Care>) => setDraft(normaliseCare({ ...care, ...patch }));

  const save = (next: Care | undefined) => {
    useCloset.getState().updateGarment(garment.id, { care: next });
    haptic.success();
    toast(t('care.saved'));
    goBack('/closet');
  };

  return (
    <ScrollView style={{ backgroundColor: colors.surface }} contentContainerStyle={{ padding: 20, gap: 18 }}>
      <ModalHeader title={t('care.title')} />
      <Txt color="textMuted">{t('care.body')}</Txt>
      {inferred && !draft ? (
        <View style={[styles.note, { backgroundColor: colors.surfaceHigh, borderRadius: radii.field }]}>
          <Icon name="wand" size={18} color={colors.textMuted} />
          <Txt variant="caption" color="textMuted" style={{ flex: 1 }}>
            {t('care.inferred')}
          </Txt>
        </View>
      ) : null}

      <View style={{ gap: 10 }}>
        <Txt variant="bodyStrong">{t('care.label')}</Txt>
        <Segmented<WashMethod>
          value={care.wash}
          // Out of the machine, the dryer is off unless the label says otherwise.
          onChange={(wash) => change(wash === 'machine' ? { wash } : { wash, dryer: false })}
          options={WASH_METHODS.map((m) => ({ value: m, label: t(`care.${m}`) }))}
        />
      </View>

      {care.wash === 'machine' ? (
        <View style={{ gap: 10 }}>
          <Txt variant="bodyStrong">{t('care.tempLabel')}</Txt>
          <Segmented<string>
            value={String(care.temp ?? 30)}
            onChange={(temp) => change({ temp: Number(temp) as Care['temp'] })}
            options={WASH_TEMPS.map((v) => ({ value: String(v), label: t('care.degrees', { value: v }) }))}
          />
        </View>
      ) : null}

      {care.wash === 'dryClean' ? null : (
        <View style={styles.row}>
          <Txt variant="bodyStrong" style={{ flex: 1 }}>
            {t('care.dryerLabel')}
          </Txt>
          <Toggle value={care.dryer} onValueChange={(dryer) => change({ dryer })} label={t('care.dryerLabel')} />
        </View>
      )}

      <Button label={t('common.save')} icon="check" size="lg" onPress={() => save(care)} />
      {inferred ? null : <Button label={t('care.reset')} icon="undo" variant="ghost" onPress={() => save(undefined)} />}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  note: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16 },
});
