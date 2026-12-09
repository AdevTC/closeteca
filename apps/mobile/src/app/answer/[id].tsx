import { ANSWER_MAX, normalizeShopUrl, storeFromUrl } from '@closeteca/core';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { GarmentArt } from '@/components/garment-art';
import { EmptyState, Field } from '@/components/ui/bits';
import { Button } from '@/components/ui/button';
import { ModalHeader } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { haptic, toast } from '@/lib/feedback';
import { useI18n } from '@/lib/i18n';
import { goBack } from '@/lib/nav';
import { answerQuestion, dismissQuestion, useSocial } from '@/lib/social';
import { useCloset } from '@/lib/store';
import { useTheme } from '@/lib/theme';

/** Answer "where's it from?" with words, a shop and a link — prefilled from the garment's purchase. */
export default function AnswerSheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useI18n();
  const { colors } = useTheme();
  const question = useSocial((s) => s.questions.find((q) => q.id === id));
  const garment = useCloset((s) => s.garments.find((g) => g.id === question?.garmentId));
  const asker = useSocial((s) => (question ? s.people[question.askerId] : undefined));

  if (!question || question.status !== 'open') {
    return (
      <View style={{ flex: 1, backgroundColor: colors.surface, padding: 20, gap: 18 }}>
        <ModalHeader />
        <EmptyState icon="question" message={t('social.garmentGone')} />
      </View>
    );
  }
  return <AnswerForm id={question.id} message={question.message} askerName={asker?.name ?? ''} askerId={question.askerId} garment={garment} />;
}

function AnswerForm({ id, message, askerName, askerId, garment }: { id: string; message?: string; askerName: string; askerId: string; garment?: ReturnType<typeof useCloset.getState>['garments'][number] }) {
  const { t } = useI18n();
  const { colors, radii } = useTheme();
  const store0 = garment?.purchase?.store ?? '';
  const [text, setText] = useState(() => (store0 ? t('social.answerPrefill', { store: store0 }) : ''));
  const [link, setLink] = useState(garment?.purchase?.url ?? '');
  const [store, setStore] = useState(store0);
  const [busy, setBusy] = useState<'send' | 'dismiss' | null>(null);
  const url = link.trim() ? normalizeShopUrl(link) : null;
  const badLink = link.trim().length > 0 && !url;

  const send = () => {
    setBusy('send');
    answerQuestion(id, { text, url: url ?? undefined, store: store.trim() || (url ? storeFromUrl(url) : undefined) })
      .then(() => {
        haptic.success();
        toast(t('social.answerSent'));
        goBack('/questions');
      })
      .catch(() => toast(t('social.failed')))
      .finally(() => setBusy(null));
  };

  const dismiss = () => {
    setBusy('dismiss');
    dismissQuestion(id)
      .then(() => {
        toast(t('social.dismissed'));
        goBack('/questions');
      })
      .catch(() => toast(t('social.failed')))
      .finally(() => setBusy(null));
  };

  return (
    <ScrollView style={{ backgroundColor: colors.surface }} contentContainerStyle={{ padding: 20, gap: 16 }} keyboardShouldPersistTaps="handled">
      <ModalHeader title={t('social.answerTitle', { name: askerName })} />
      <View style={styles.row}>
        <View style={[styles.thumb, { backgroundColor: colors.garmentStage, borderRadius: radii.field }]}>{garment ? <GarmentArt garment={garment} size={70} /> : null}</View>
        <View style={{ flex: 1, gap: 4 }}>
          <Txt variant="bodyStrong">{garment?.name ?? ''}</Txt>
          {message ? <Txt color="textMuted">“{message}”</Txt> : null}
        </View>
      </View>
      <Field value={text} onChangeText={setText} multiline maxLength={ANSWER_MAX} placeholder={t('social.answerPlaceholder')} accessibilityLabel={t('social.yourAnswer')} />
      <Field
        icon="link"
        value={link}
        onChangeText={(v) => {
          setLink(v);
          const n = normalizeShopUrl(v);
          if (n && !store.trim()) setStore(storeFromUrl(n) ?? '');
        }}
        placeholder={t('social.answerLink')}
        accessibilityLabel={t('social.answerLink')}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
      />
      {badLink ? (
        <Txt variant="label" style={{ color: colors.danger }}>
          {t('social.badLink')}
        </Txt>
      ) : null}
      <Field icon="store" value={store} onChangeText={setStore} placeholder={t('social.answerStore')} accessibilityLabel={t('social.answerStore')} maxLength={80} />
      <Button label={t('social.sendAnswer')} icon="send" size="lg" loading={busy === 'send'} disabled={(!text.trim() && !url) || badLink} onPress={send} />
      <View style={styles.row}>
        <Button label={t('social.dismiss')} variant="ghost" size="sm" loading={busy === 'dismiss'} onPress={dismiss} />
        <Button label={t('social.report')} icon="flag" variant="ghost" size="sm" onPress={() => router.push({ pathname: '/report', params: { question: id, profile: askerId, name: askerName } })} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  thumb: { width: 84, height: 84, alignItems: 'center', justifyContent: 'center' },
});
