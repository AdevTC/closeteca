import { feedDay, shopLink, type FeedPost } from '@closeteca/core';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Pressable, StyleSheet, View } from 'react-native';

import { OutfitFlatlay } from '@/components/outfit-flatlay';
import { Avatar } from '@/components/ui/bits';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Txt } from '@/components/ui/text';
import { haptic, toast } from '@/lib/feedback';
import { localToday } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { toggleLikeOn, type SocialMode } from '@/lib/social';
import { useTheme } from '@/lib/theme';

/** A friend's outfit of the day: who, the flat-lay, where each piece is from, likes and comments. */
export function PostCard({ post, mode, width }: { post: FeedPost; mode: SocialMode; width: number }) {
  const { t } = useI18n();
  const { colors, radii, fonts } = useTheme();
  const day = feedDay(post.date, localToday());
  const last = post.comments[post.comments.length - 1];
  const openProfile = () => router.push({ pathname: '/friend/[id]', params: { id: post.person.id } });
  const openComments = () => router.push({ pathname: '/comments/[id]', params: { id: post.id } });

  const like = () => {
    haptic.tap();
    toggleLikeOn(post, mode).catch(() => toast(t('social.failed')));
  };

  return (
    <View style={[styles.post, { backgroundColor: colors.surface, borderRadius: radii.sheet }]}>
      <Pressable accessibilityRole="button" onPress={openProfile} style={styles.head}>
        <Avatar name={post.person.name} hue={post.person.avatarHue} />
        <View style={{ flex: 1 }}>
          <Txt variant="bodyStrong">{post.person.name}</Txt>
          <Txt variant="caption">
            @{post.person.handle}
            {day !== 'earlier' ? `, ${t(day === 'today' ? 'social.dayToday' : 'social.dayYesterday')}` : ''}
          </Txt>
        </View>
        <Icon name="chevron" size={18} color={colors.textMuted} />
      </Pressable>

      <OutfitFlatlay garments={post.garments} width={width - 28} interactive={false} />

      <View style={{ gap: 8 }}>
        {post.garments.map((g) => (
          <View key={g.id} style={styles.wornRow}>
            <View style={{ flex: 1 }}>
              <Txt variant="label" numberOfLines={1}>
                {g.name}
              </Txt>
              {g.purchase?.store ? (
                <Txt variant="caption" numberOfLines={1}>
                  {t('social.boughtAt', { store: g.purchase.store })}
                </Txt>
              ) : null}
            </View>
            {g.purchase?.url ? (
              <Button label={t('social.goToShop')} icon="link" variant="ghost" size="sm" onPress={() => void WebBrowser.openBrowserAsync(shopLink(g.purchase!.url!, 'feed'))} />
            ) : (
              <Button label={t('social.askWhere')} icon="question" variant="ghost" size="sm" onPress={() => router.push({ pathname: '/ask/[id]', params: { id: g.id } })} />
            )}
          </View>
        ))}
        {post.hiddenCount > 0 ? <Txt variant="caption">{t('social.hiddenGarments', { count: post.hiddenCount })}</Txt> : null}
      </View>

      <View style={[styles.actions, { borderTopColor: colors.line }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('social.like')}
          accessibilityState={{ selected: post.likedByMe }}
          hitSlop={8}
          onPress={like}
          style={styles.action}>
          <Icon name={post.likedByMe ? 'heartFill' : 'heart'} size={20} color={post.likedByMe ? colors.accent : colors.text} />
          <Txt variant="label">{t('social.likes', { count: post.likes })}</Txt>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={t('social.comments')} hitSlop={8} onPress={openComments} style={styles.action}>
          <Icon name="comment" size={20} color={colors.text} />
          <Txt variant="label">{t('social.commentsCount', { count: post.comments.length })}</Txt>
        </Pressable>
      </View>

      {last ? (
        <Pressable accessibilityRole="button" onPress={openComments}>
          <Txt variant="label" numberOfLines={2}>
            <Txt variant="label" style={{ fontFamily: fonts.bodySemibold }}>
              {last.author.name}{' '}
            </Txt>
            <Txt variant="label" color="textMuted">
              {last.body}
            </Txt>
          </Txt>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  post: { padding: 14, gap: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  wornRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  actions: { flexDirection: 'row', gap: 22, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32 },
});
