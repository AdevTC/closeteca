import { questionBoxes, shopLink, type WhereFromQuestion } from '@closeteca/core';
import { router, useFocusEffect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GarmentArt } from '@/components/garment-art';
import { Card, EmptyState } from '@/components/ui/bits';
import { Button } from '@/components/ui/button';
import { ModalHeader } from '@/components/ui/screen';
import { Segmented } from '@/components/ui/segmented';
import { Txt } from '@/components/ui/text';
import { useI18n } from '@/lib/i18n';
import { markAnswersSeen, useSocial, useSocialLoader, useSocialMode } from '@/lib/social';
import { accountId, useCloset } from '@/lib/store';
import { useTheme } from '@/lib/theme';

type Tab = 'forYou' | 'asked';

/** "Where's it from?" both ways: questions about my garments, and answers to mine. */
export default function QuestionsScreen() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const mode = useSocialMode();
  const questions = useSocial((s) => s.questions);
  const status = useSocial((s) => s.status);
  const me = accountId() ?? '';
  const boxes = questionBoxes(questions, me);
  const [tab, setTab] = useState<Tab>(boxes.toAnswer.length || !boxes.asked.length ? 'forYou' : 'asked');
  useSocialLoader(mode);

  // Reading the answers tab clears its badge.
  useFocusEffect(
    useCallback(() => {
      if (tab !== 'asked') return;
      const timer = setTimeout(() => void markAnswersSeen(), 1200);
      return () => clearTimeout(timer);
    }, [tab]),
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 40, gap: 18 }}>
        <ModalHeader mode="back" title={t('social.questions')} />
        {mode === 'demo' ? (
          <EmptyState icon="question" message={t('social.questionsDemo')} />
        ) : (
          <>
            <Segmented<Tab>
              value={tab}
              onChange={setTab}
              options={[
                { value: 'forYou', label: t('social.forYou'), count: boxes.toAnswer.length || undefined },
                { value: 'asked', label: t('social.yourQuestions'), count: boxes.asked.filter((q) => q.status === 'answered' && !q.seenAt).length || undefined },
              ]}
            />
            {status === 'loading' ? <ActivityIndicator color={colors.accent} /> : null}
            {tab === 'forYou' ? (
              boxes.toAnswer.length + boxes.answeredByMe.length === 0 ? (
                <EmptyState icon="question" message={t('social.noQuestionsForYou')} />
              ) : (
                [...boxes.toAnswer, ...boxes.answeredByMe].map((q) => <ForMe key={q.id} q={q} />)
              )
            ) : boxes.asked.length === 0 ? (
              <EmptyState icon="question" message={t('social.noQuestionsAsked')} action={t('social.search')} onAction={() => router.push('/search')} />
            ) : (
              boxes.asked.map((q) => <Mine key={q.id} q={q} />)
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function Thumb({ garment }: { garment?: Parameters<typeof GarmentArt>[0]['garment'] }) {
  const { colors, radii } = useTheme();
  return <View style={[styles.thumb, { backgroundColor: colors.garmentStage, borderRadius: radii.field }]}>{garment ? <GarmentArt garment={garment} size={56} /> : null}</View>;
}

/** Someone asked about my garment. */
function ForMe({ q }: { q: WhereFromQuestion }) {
  const { t } = useI18n();
  const garment = useCloset((s) => s.garments.find((g) => g.id === q.garmentId));
  const asker = useSocial((s) => s.people[q.askerId]);
  return (
    <Card>
      <View style={styles.row}>
        <Thumb garment={garment} />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="bodyStrong" numberOfLines={1}>
            {garment?.name ?? t('social.garmentGone')}
          </Txt>
          <Txt variant="caption">{t('social.askedYou', { name: asker?.name ?? '' })}</Txt>
        </View>
      </View>
      {q.message ? <Txt>“{q.message}”</Txt> : null}
      {q.status === 'answered' ? (
        <Txt variant="label" color="textMuted">
          {t('social.yourAnswer')}: {q.answer}
        </Txt>
      ) : (
        <Button label={t('social.answer')} icon="send" size="sm" onPress={() => router.push({ pathname: '/answer/[id]', params: { id: q.id } })} style={{ alignSelf: 'flex-start' }} />
      )}
    </Card>
  );
}

/** I asked about someone's garment. */
function Mine({ q }: { q: WhereFromQuestion }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const shared = useSocial((s) => s.shared[q.garmentId]);
  const owner = useSocial((s) => s.people[q.ownerId]);
  const unread = q.status === 'answered' && !q.seenAt;
  return (
    <Card tone={unread ? 'accent' : 'surface'}>
      <View style={styles.row}>
        <Thumb garment={shared?.garment} />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="bodyStrong" numberOfLines={1}>
            {shared?.garment.name ?? t('social.garmentGone')}
          </Txt>
          <Txt variant="caption">{t('social.youAsked', { name: owner?.name ?? '' })}</Txt>
        </View>
      </View>
      {q.status === 'answered' ? (
        <>
          {q.answer ? <Txt>{q.answer}</Txt> : null}
          {q.answerUrl ? (
            <Button
              label={q.answerStore ? t('social.goToStore', { store: q.answerStore }) : t('social.goToShop')}
              icon="link"
              variant="secondary"
              size="sm"
              onPress={() => void WebBrowser.openBrowserAsync(shopLink(q.answerUrl!))}
              style={{ alignSelf: 'flex-start' }}
            />
          ) : q.answerStore ? (
            <Txt variant="label" color="textMuted">
              {t('social.boughtAt', { store: q.answerStore })}
            </Txt>
          ) : null}
        </>
      ) : (
        <Txt variant="label" style={{ color: colors.textMuted }}>
          {t('social.waiting')}
        </Txt>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  thumb: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center' },
});
