import { FEATURES, formatSize, profileUrl, questionBoxes } from '@closeteca/core';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';

import { FitBadge } from '@/components/fit-badge';
import { GarmentArt } from '@/components/garment-art';
import { MiniOutfit } from '@/components/outfit-flatlay';
import { PostCard } from '@/components/social/post-card';
import { Avatar, Card, EmptyState } from '@/components/ui/bits';
import { Button, IconButton } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { Segmented } from '@/components/ui/segmented';
import { Txt } from '@/components/ui/text';
import { useActivityLoader, useActivityView } from '@/lib/activity';
import { formatMoney } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { shareLink } from '@/lib/share';
import { refreshSocial, socialData, useSocialLoader, useSocialMode, useSocialView, type SocialMode, type SocialView } from '@/lib/social';
import { accountId, useCloset } from '@/lib/store';
import { useTheme } from '@/lib/theme';

type Tab = 'friends' | 'market';

export default function SocialScreen() {
  const { t, locale } = useI18n();
  const mode = useSocialMode();
  const view = useSocialView(mode);
  const [tab, setTab] = useState<Tab>('friends');
  useSocialLoader(mode);
  useActivityLoader(mode);
  const activity = useActivityView(mode);

  const badge = mode === 'live' ? questionBoxes(view.questions, accountId() ?? '').badge : 0;
  const requests = view.graph.requests.length;
  const listings = FEATURES.marketplace && mode === 'demo' ? socialData(locale).listings : [];

  return (
    <Screen
      title={t('social.title')}
      right={
        <>
          <IconButton icon="search" label={t('social.search')} onPress={() => router.push('/search')} />
          <IconButton icon="question" label={t('social.questions')} badge={badge} onPress={() => router.push('/questions')} />
          <IconButton icon="personAdd" label={t('social.people')} badge={requests} onPress={() => router.push({ pathname: '/people', params: { tab: requests ? 'requests' : 'following' } })} />
          <IconButton icon="bell" label={t('activity.title')} badge={activity.unread} onPress={() => router.push('/activity')} />
        </>
      }>
      {FEATURES.marketplace ? (
        <View style={{ marginTop: -8 }}>
          <Segmented<Tab>
            value={tab}
            onChange={setTab}
            options={[
              { value: 'friends', label: t('social.segmentFriends') },
              { value: 'market', label: t('social.segmentMarket'), count: listings.length || undefined },
            ]}
          />
        </View>
      ) : null}

      {tab === 'friends' || !FEATURES.marketplace ? <Friends mode={mode} view={view} badge={badge} /> : <Market listings={listings} />}
    </Screen>
  );
}

function Friends({ mode, view, badge }: { mode: SocialMode; view: SocialView; badge: number }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const handle = useCloset((s) => s.profile.handle);
  const contentWidth = Math.min(width, 560) - 40;
  const requests = view.graph.requests.length;
  const today = view.mine[0];
  const suspended = useCloset((s) => !!s.profile.suspendedAt) && mode === 'live';
  const share = () => void shareLink(t('social.inviteMessage', { url: profileUrl(handle) }), profileUrl(handle));

  if (mode === 'live' && view.status === 'loading') {
    return <ActivityIndicator color={colors.accent} style={{ marginTop: 40 }} />;
  }

  return (
    <>
      {suspended ? (
        <Card tone="accent" style={{ gap: 6 }}>
          <View style={styles.banner}>
            <Icon name="block" size={20} color={colors.danger} />
            <Txt variant="bodyStrong" style={{ flex: 1 }}>
              {t('moderation.yourSuspendedTitle')}
            </Txt>
          </View>
          <Txt color="textMuted">{t('moderation.yourSuspendedBody')}</Txt>
        </Card>
      ) : null}

      {view.status === 'offline' || view.status === 'error' ? (
        <View style={styles.notice} accessibilityLiveRegion="polite">
          <Icon name="cloudOff" size={16} color={colors.textMuted} />
          <Txt variant="label" color="textMuted" style={{ flex: 1 }}>
            {t(view.status === 'offline' ? 'social.offline' : 'social.loadFailed')}
          </Txt>
          <Button label={t('social.retry')} variant="ghost" size="sm" onPress={() => void refreshSocial()} />
        </View>
      ) : null}

      {requests > 0 ? (
        <Banner icon="personAdd" text={t('social.requestsBanner', { count: requests })} onPress={() => router.push({ pathname: '/people', params: { tab: 'requests' } })} />
      ) : null}
      {badge > 0 ? <Banner icon="question" text={t('social.questionsBanner', { count: badge })} onPress={() => router.push('/questions')} /> : null}

      {view.stories.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 18, paddingHorizontal: 20 }}>
          {view.stories.map((f) => (
            <Pressable key={f.id} accessibilityRole="button" accessibilityLabel={f.name} onPress={() => router.push({ pathname: '/friend/[id]', params: { id: f.id } })} style={styles.story}>
              <View style={[styles.ring, { borderColor: f.follow === 'following' ? colors.accent : colors.line }]}>
                <Avatar name={f.name} hue={f.avatarHue} size={58} />
              </View>
              <Txt variant="caption" style={{ color: colors.text }} numberOfLines={1}>
                {f.name}
              </Txt>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      {today ? (
        <Card onPress={() => router.push({ pathname: '/comments/[id]', params: { id: today.id } })}>
          <View style={styles.mine}>
            <MiniOutfit garments={today.garments} size={64} />
            <View style={{ flex: 1, gap: 2 }}>
              <Txt variant="bodyStrong">{t('social.yourOutfit')}</Txt>
              <Txt variant="caption">{t('social.yourOutfitHint')}</Txt>
              <View style={styles.counts}>
                <Icon name={today.likes ? 'heartFill' : 'heart'} size={14} color={today.likes ? colors.accent : colors.textMuted} />
                <Txt variant="label">{t('social.likes', { count: today.likes })}</Txt>
                <Icon name="comment" size={14} color={colors.textMuted} />
                <Txt variant="label">{t('social.commentsCount', { count: today.comments.length })}</Txt>
              </View>
            </View>
          </View>
        </Card>
      ) : null}

      {view.feed.map((post) => (
        <PostCard key={post.id} post={post} mode={mode} width={contentWidth} />
      ))}

      {mode === 'live' && view.feed.length === 0 ? (
        view.graph.following.length === 0 ? (
          <View style={{ gap: 12 }}>
            <EmptyState icon="social" message={t('social.emptyFollow')} action={t('social.search')} onAction={() => router.push('/search')} />
            {handle ? <Button label={t('social.shareProfile')} icon="share" variant="ghost" onPress={share} /> : null}
          </View>
        ) : (
          <EmptyState icon="today" message={t('social.emptyFeed')} />
        )
      ) : null}
    </>
  );
}

function Banner({ icon, text, onPress }: { icon: 'personAdd' | 'question'; text: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Card tone="accent" onPress={onPress}>
      <View style={styles.banner}>
        <Icon name={icon} size={20} color={colors.text} />
        <Txt variant="bodyStrong" style={{ flex: 1 }}>
          {text}
        </Txt>
        <Icon name="chevron" size={18} color={colors.textMuted} />
      </View>
    </Card>
  );
}

function Market({ listings }: { listings: ReturnType<typeof socialData>['listings'] }) {
  const { t, locale } = useI18n();
  const { colors, radii } = useTheme();
  const { width } = useWindowDimensions();
  const half = (Math.min(width, 560) - 40 - 14) / 2;
  const { friends } = socialData(locale);

  if (listings.length === 0) return <EmptyState icon="store" message={t('social.marketSoon')} />;

  return (
    <>
      <Txt color="textMuted" style={{ marginTop: -8 }}>
        {t('social.marketTitle')}
      </Txt>
      <View style={styles.grid}>
        {listings.map((l) => {
          const seller = friends.find((f) => f.id === l.friendId);
          return (
            <Pressable key={l.id} accessibilityRole="button" accessibilityLabel={`${l.garment.name}, ${formatMoney(l.price, locale)}`} onPress={() => router.push({ pathname: '/listing/[id]', params: { id: l.id } })} style={{ width: half, gap: 6 }}>
              <View style={[styles.listingStage, { height: half * 1.1, backgroundColor: colors.garmentStage, borderRadius: radii.tile }]}>
                <GarmentArt garment={l.garment} size={half * 0.76} />
                <View style={[styles.price, { backgroundColor: colors.bg, borderRadius: radii.chip }]}>
                  <Txt variant="label">{formatMoney(l.price, locale)}</Txt>
                </View>
              </View>
              <Txt variant="label" numberOfLines={1}>
                {l.garment.name}
              </Txt>
              <Txt variant="caption" numberOfLines={1}>
                {formatSize(l.garment.size)}, {seller?.name}
              </Txt>
              <FitBadge garment={l.garment} />
            </Pressable>
          );
        })}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  story: { alignItems: 'center', gap: 6, maxWidth: 72 },
  ring: { padding: 3, borderRadius: 40, borderWidth: 2 },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  mine: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  counts: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, rowGap: 24 },
  listingStage: { alignItems: 'center', justifyContent: 'center' },
  price: { position: 'absolute', bottom: 8, left: 8, paddingHorizontal: 10, paddingVertical: 4 },
});
