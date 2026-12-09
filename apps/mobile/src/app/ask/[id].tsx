import { hasOpenQuestion, QUESTION_MAX } from '@closeteca/core';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { GarmentArt } from '@/components/garment-art';
import { EmptyState, Field } from '@/components/ui/bits';
import { Button } from '@/components/ui/button';
import { ModalHeader } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { haptic, toast } from '@/lib/feedback';
import { useI18n } from '@/lib/i18n';
import { goBack } from '@/lib/nav';
import { askWhereFrom, findDemoGarment, loadSharedGarment, personName, useSocial, useSocialMode, type SharedGarment } from '@/lib/social';
import { accountId, useCloset } from '@/lib/store';
import { useTheme } from '@/lib/theme';

/** "Where's it from?" — the question that turns a friend's closet into a shopping list. */
export default function AskSheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const mode = useSocialMode();
  const { t } = useI18n();
  const { colors } = useTheme();
  const cached = useSocial((s) => (id ? s.shared[id] : undefined));
  const [fetched, setFetched] = useState<{ id: string; found: SharedGarment | null } | null>(null);

  useEffect(() => {
    if (mode !== 'live' || !id || cached) return;
    let alive = true;
    loadSharedGarment(id).then(
      (found) => alive && setFetched({ id, found: found ?? null }),
      () => alive && setFetched({ id, found: null }),
    );
    return () => {
      alive = false;
    };
  }, [mode, id, cached]);

  const found = mode === 'demo' ? findDemoGarment(id) : (cached ?? (fetched?.id === id ? fetched.found : undefined));
  if (found === undefined && mode === 'live') {
    return (
      <View style={{ flex: 1, backgroundColor: colors.surface, padding: 20 }}>
        <ActivityIndicator color={colors.accent} style={{ marginTop: 40 }} />
      </View>
    );
  }
  if (!found) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.surface, padding: 20, gap: 18 }}>
        <ModalHeader />
        <EmptyState icon="question" message={t('social.garmentGone')} />
      </View>
    );
  }
  return <AskForm found={found} mode={mode} />;
}

function AskForm({ found, mode }: { found: SharedGarment; mode: 'demo' | 'live' }) {
  const { t } = useI18n();
  const { colors, radii } = useTheme();
  const { garment, ownerId } = found;
  const askWhere = useCloset((s) => s.askWhere);
  const demoAsked = useCloset((s) => s.askedAbout.includes(garment.id));
  const liveAsked = useSocial((s) => hasOpenQuestion(s.questions, accountId() ?? '', garment.id));
  const alreadyAsked = mode === 'demo' ? demoAsked : liveAsked;
  const [message, setMessage] = useState(() => t('social.askWherePlaceholder'));
  const [busy, setBusy] = useState(false);
  const liveName = useSocial((s) => s.people[ownerId]?.name);
  const name = liveName ?? personName(ownerId);

  const send = () => {
    const done = () => {
      haptic.success();
      toast(t('social.askSent'));
      goBack('/social');
    };
    if (mode === 'demo') {
      askWhere(garment.id);
      done();
      return;
    }
    setBusy(true);
    askWhereFrom(found, message)
      .then(done)
      .catch(() => toast(t('social.failed')))
      .finally(() => setBusy(false));
  };

  return (
    <ScrollView style={{ backgroundColor: colors.surface }} contentContainerStyle={{ padding: 20, gap: 18 }} keyboardShouldPersistTaps="handled">
      <ModalHeader title={name ? t('social.askWhereTitle', { name }) : t('social.askWhere')} />
      <View style={styles.row}>
        <View style={[styles.thumb, { backgroundColor: colors.garmentStage, borderRadius: radii.field }]}>
          <GarmentArt garment={garment} size={84} />
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Txt variant="bodyStrong">{garment.name}</Txt>
          {garment.brand ? <Txt variant="caption">{garment.brand}</Txt> : null}
        </View>
      </View>
      {alreadyAsked ? (
        <Txt color="textMuted">{t('social.askSent')}</Txt>
      ) : (
        <>
          <Field value={message} onChangeText={setMessage} multiline maxLength={QUESTION_MAX} accessibilityLabel={t('social.askWherePlaceholder')} />
          <Button label={t('social.send')} icon="send" size="lg" loading={busy} disabled={!message.trim()} onPress={send} />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  thumb: { width: 100, height: 100, alignItems: 'center', justifyContent: 'center' },
});
