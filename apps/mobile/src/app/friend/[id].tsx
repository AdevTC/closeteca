import { computeStyleDNA, midSentence, profileUrl, shopLink } from '@closeteca/core';
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GarmentTile } from '@/components/garment-tile';
import { FollowButton } from '@/components/social/follow-button';
import { Avatar, Card, EmptyState } from '@/components/ui/bits';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { ModalHeader } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { confirmDestructive, haptic, toast } from '@/lib/feedback';
import { useI18n } from '@/lib/i18n';
import { goBack } from '@/lib/nav';
import { shareLink } from '@/lib/share';
import { block, usePerson, useSocial, useSocialMode } from '@/lib/social';
import { useCloset } from '@/lib/store';
import { useTheme } from '@/lib/theme';

/** Someone's profile: who they are, how you relate, and the part of their closet you can see. */
export default function FriendScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const mode = useSocialMode();
  const { page, loading, failed, reload } = usePerson(id, mode);
  const { t, locale } = useI18n();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // Follow changes made here (or elsewhere) show up without refetching the whole page.
  const liveFollow = useSocial((s) => (id ? s.relations[id] : undefined));
  const demoFollowing = useCloset((s) => s.following.includes(id ?? ''));
  const [busy, setBusy] = useState(false);
  const contentWidth = Math.min(width, 560) - 40;
  const tile = (contentWidth - 14) / 2;

  const shell = (children: React.ReactNode) => (
    <View style={{ flex: 1, padding: 20, paddingTop: insets.top + 12, backgroundColor: colors.bg, gap: 20 }}>
      <ModalHeader mode="back" />
      {children}
    </View>
  );

  if (loading) return shell(<ActivityIndicator color={colors.accent} style={{ marginTop: 40 }} />);
  if (!page) return shell(<EmptyState icon="social" message={t(failed ? 'social.loadFailed' : 'social.personGone')} action={failed ? t('social.retry') : undefined} onAction={reload} />);

  const person = {
    ...page.person,
    follow: mode === 'demo' ? (demoFollowing ? ('following' as const) : ('none' as const)) : (liveFollow ?? page.person.follow),
  };
  // Unfollowing a private account closes the closet again.
  const locked = mode === 'live' && person.isPrivate && person.follow !== 'following';
  const garments = locked ? [] : page.garments;
  const dna = garments.length ? computeStyleDNA(garments.map((g) => g.garment)) : null;

  const doBlock = () =>
    confirmDestructive(t('social.blockTitle', { name: person.name }), t('social.blockBody'), t('social.block'), t('common.cancel'), () => {
      setBusy(true);
      block(person.id)
        .then(() => {
          haptic.success();
          toast(t('social.blockedToast', { name: person.name }));
          goBack('/social');
        })
        .catch(() => toast(t('social.failed')))
        .finally(() => setBusy(false));
    });

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40, gap: 22 }}>
        <ModalHeader mode="back" />
        <View style={styles.head}>
          <Avatar name={person.name} hue={person.avatarHue} size={76} />
          <View style={{ flex: 1, gap: 4 }}>
            <Txt variant="title">{person.name}</Txt>
            <View style={styles.inline}>
              {person.isPrivate ? <Icon name="lock" size={14} color={colors.textMuted} /> : null}
              <Txt variant="label" color="textMuted">
                @{person.handle}
                {dna ? `, ${midSentence(t(`style.${dna.primary}`), locale)}` : ''}
              </Txt>
            </View>
            {page.counts ? (
              <Txt variant="caption">
                {t('social.followersCount', { count: page.counts.followers })}, {t('social.followingCount', { count: page.counts.following })}
              </Txt>
            ) : null}
          </View>
        </View>

        <View style={styles.inline}>
          <FollowButton person={person} mode={mode} size="md" grow onChange={(next) => next === 'following' && reload()} />
          {mode === 'live' ? (
            <Button
              label={t('social.shareThisProfile')}
              icon="share"
              variant="secondary"
              onPress={() => void shareLink(t('social.profileMessage', { name: person.name, url: profileUrl(person.handle) }), profileUrl(person.handle))}
            />
          ) : null}
        </View>

        {locked ? (
          <Card>
            <View style={styles.inline}>
              <Icon name="lock" size={20} color={colors.text} />
              <Txt variant="subheading">{t('social.privateAccount')}</Txt>
            </View>
            <Txt color="textMuted">{t('social.lockedBody', { name: person.name })}</Txt>
          </Card>
        ) : (
          <>
            <Txt variant="heading">{t('social.closetOf', { name: person.name })}</Txt>
            {garments.length === 0 ? <EmptyState icon="closet" message={t('social.nothingShared')} /> : null}
            <View style={styles.grid}>
              {garments.map(({ garment: g }) => (
                <View key={g.id} style={{ width: tile, gap: 8 }}>
                  <GarmentTile garment={g} width={tile} showStatus={false} onPress={() => router.push({ pathname: '/ask/[id]', params: { id: g.id } })} subtitle={g.purchase?.store ? t('social.boughtAt', { store: g.purchase.store }) : undefined} />
                  {g.purchase?.url ? (
                    <Button label={t('social.goToShop')} icon="link" variant="ghost" size="sm" onPress={() => void WebBrowser.openBrowserAsync(shopLink(g.purchase!.url!, 'closet'))} />
                  ) : (
                    <Button label={t('social.askWhere')} icon="question" variant="ghost" size="sm" onPress={() => router.push({ pathname: '/ask/[id]', params: { id: g.id } })} />
                  )}
                </View>
              ))}
            </View>
          </>
        )}

        {mode === 'live' ? (
          <View style={[styles.safety, { borderTopColor: colors.line }]}>
            <Button label={t('social.block')} icon="block" variant="ghost" size="sm" loading={busy} onPress={doBlock} />
            <Button label={t('social.report')} icon="flag" variant="ghost" size="sm" onPress={() => router.push({ pathname: '/report', params: { profile: person.id, name: person.name } })} />
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, rowGap: 22 },
  safety: { flexDirection: 'row', gap: 8, paddingTop: 16, borderTopWidth: StyleSheet.hairlineWidth },
});
