import { COMMENT_MAX } from '@closeteca/core';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { Avatar, EmptyState, Field } from '@/components/ui/bits';
import { Button, IconButton } from '@/components/ui/button';
import { ModalHeader } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { haptic, toast } from '@/lib/feedback';
import { useI18n } from '@/lib/i18n';
import { addComment, deleteComment, findPost, useSocial, useSocialLoader, useSocialMode } from '@/lib/social';
import { accountId } from '@/lib/store';
import { useTheme } from '@/lib/theme';

/** Comments on an outfit of the day. */
export default function CommentsSheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const mode = useSocialMode();
  const { t } = useI18n();
  const { colors } = useTheme();
  // Re-render on any social change so new comments show up.
  useSocial((s) => s.feed);
  useSocial((s) => s.mine);
  useSocial((s) => s.demoComments);
  // Opened from a notification, the feed may not be loaded yet.
  useSocialLoader(mode);
  const loadedAt = useSocial((s) => s.loadedAt);
  const status = useSocial((s) => s.status);
  const post = findPost(id, mode);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  if (!post) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.surface, padding: 20, gap: 18 }}>
        <ModalHeader title={t('social.comments')} />
        {mode === 'live' && !loadedAt && status !== 'error' && status !== 'offline' ? (
          <ActivityIndicator color={colors.accent} style={{ marginTop: 24 }} />
        ) : (
          <EmptyState icon="comment" message={t(mode === 'live' && loadedAt ? 'social.postGone' : 'social.loadFailed')} />
        )}
      </View>
    );
  }

  const send = () => {
    setBusy(true);
    addComment(post, text, mode)
      .then(() => {
        haptic.tap();
        setText('');
      })
      .catch(() => toast(t('social.failed')))
      .finally(() => setBusy(false));
  };

  const me = accountId();

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }} keyboardShouldPersistTaps="handled">
        <ModalHeader title={t('social.comments')} />
        {post.comments.length === 0 ? <Txt color="textMuted">{t('social.noComments')}</Txt> : null}
        {post.comments.map((c) => (
          <View key={c.id} style={styles.comment}>
            <Avatar name={c.author.name} hue={c.author.avatarHue} size={34} />
            <View style={{ flex: 1, gap: 2 }}>
              <Txt variant="label">{c.author.name}</Txt>
              <Txt>{c.body}</Txt>
              <View style={styles.tools}>
                {c.canDelete ? (
                  <Button
                    label={t('social.deleteComment')}
                    variant="ghost"
                    size="sm"
                    onPress={() => deleteComment(post, c.id, mode).catch(() => toast(t('social.failed')))}
                  />
                ) : null}
                {mode === 'live' && c.author.id !== me ? (
                  <Button
                    label={t('social.report')}
                    variant="ghost"
                    size="sm"
                    onPress={() => router.push({ pathname: '/report', params: { comment: c.id, profile: c.author.id, name: c.author.name } })}
                  />
                ) : null}
              </View>
            </View>
          </View>
        ))}
        <View style={styles.composer}>
          <View style={{ flex: 1 }}>
            <Field value={text} onChangeText={setText} placeholder={t('social.commentPlaceholder')} accessibilityLabel={t('social.commentPlaceholder')} maxLength={COMMENT_MAX} multiline onSubmitEditing={send} />
          </View>
          <IconButton icon="send" tone="accent" label={t('social.send')} onPress={() => !busy && text.trim() && send()} />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  comment: { flexDirection: 'row', gap: 12 },
  tools: { flexDirection: 'row', gap: 4, marginLeft: -10 },
  composer: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
