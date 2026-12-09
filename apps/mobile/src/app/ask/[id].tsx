import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { GarmentArt } from '@/components/garment-art';
import { EmptyState, Field } from '@/components/ui/bits';
import { Button } from '@/components/ui/button';
import { ModalHeader } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { haptic, toast } from '@/lib/feedback';
import { useI18n } from '@/lib/i18n';
import { findFriendGarment } from '@/lib/social';
import { useVault } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { goBack } from '@/lib/nav';

/** "Where's it from?" — the question that turns a friend's closet into a shopping list. */
export default function AskSheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const found = findFriendGarment(id);
  const { t } = useI18n();
  const { colors, radii } = useTheme();
  const askWhere = useVault((s) => s.askWhere);
  const alreadyAsked = useVault((s) => s.askedAbout.includes(id ?? ''));
  const [message, setMessage] = useState(() => t('social.askWherePlaceholder'));

  if (!found) return <EmptyState icon="question" message={t('closet.noResults')} />;
  const { friend, garment } = found;

  return (
    <ScrollView style={{ backgroundColor: colors.surface }} contentContainerStyle={{ padding: 20, gap: 18 }}>
      <ModalHeader title={t('social.askWhereTitle', { name: friend.name })} />
      <View style={styles.row}>
        <View style={[styles.thumb, { backgroundColor: colors.garmentStage, borderRadius: radii.field }]}>
          <GarmentArt garment={garment} size={84} />
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Txt variant="bodyStrong">{garment.name}</Txt>
          <Txt variant="caption">{garment.brand}</Txt>
        </View>
      </View>
      {alreadyAsked ? (
        <Txt color="textMuted">{t('social.askSent')}</Txt>
      ) : (
        <>
          <Field value={message} onChangeText={setMessage} multiline accessibilityLabel={t('social.askWherePlaceholder')} />
          <Button
            label={t('social.send')}
            icon="send"
            size="lg"
            disabled={!message.trim()}
            onPress={() => {
              askWhere(garment.id);
              haptic.success();
              toast(t('social.askSent'));
              goBack();
            }}
          />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  thumb: { width: 100, height: 100, alignItems: 'center', justifyContent: 'center' },
});
