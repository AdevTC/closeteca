import type { SocialPerson } from '@closeteca/core';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FollowButton } from '@/components/social/follow-button';
import { PersonRow } from '@/components/social/person-row';
import { EmptyState } from '@/components/ui/bits';
import { Button } from '@/components/ui/button';
import { ModalHeader } from '@/components/ui/screen';
import { Segmented } from '@/components/ui/segmented';
import { Txt } from '@/components/ui/text';
import { confirmDestructive, haptic, toast } from '@/lib/feedback';
import { useI18n } from '@/lib/i18n';
import { answerFollowRequest, listBlocked, refreshSocial, removeFollower, unblock, useSocialLoader, useSocialMode, useSocialView, type BlockedPerson } from '@/lib/social';
import { useTheme } from '@/lib/theme';

type Tab = 'requests' | 'followers' | 'following';

/** Requests to answer, followers, who I follow and who I blocked. */
export default function PeopleScreen() {
  const params = useLocalSearchParams<{ tab?: Tab }>();
  const { t } = useI18n();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const mode = useSocialMode();
  const view = useSocialView(mode);
  const [tab, setTab] = useState<Tab>(params.tab ?? 'following');
  const [busy, setBusy] = useState<string | null>(null);
  const [showBlocked, setShowBlocked] = useState(false);
  useSocialLoader(mode);

  const run = (key: string, job: () => Promise<unknown>, done?: string) => {
    setBusy(key);
    job()
      .then(() => {
        haptic.tap();
        if (done) toast(done);
      })
      .catch(() => toast(t('social.failed')))
      .finally(() => setBusy(null));
  };

  const live = mode === 'live';
  const options: Array<{ value: Tab; label: string; count?: number }> = [
    ...(live ? [{ value: 'requests' as const, label: t('social.requests'), count: view.graph.requests.length || undefined }] : []),
    { value: 'followers', label: t('social.followers') },
    { value: 'following', label: t('social.following') },
  ];

  const list = (people: SocialPerson[], empty: string, right: (p: SocialPerson) => React.ReactNode) =>
    people.length === 0 ? (
      <EmptyState icon="social" message={empty} />
    ) : (
      <View style={{ gap: 6 }}>
        {people.map((p) => (
          <PersonRow key={p.id} person={p} isPrivate={p.isPrivate} right={right(p)} />
        ))}
      </View>
    );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 40, gap: 18 }}>
        <ModalHeader mode="back" title={t('social.people')} />
        <Segmented<Tab> value={tab} onChange={setTab} options={options} />

        {live && view.status === 'loading' ? <ActivityIndicator color={colors.accent} /> : null}

        {tab === 'requests'
          ? list(view.graph.requests, t('social.noRequests'), (p) => (
              <>
                <Button label={t('social.approve')} size="sm" loading={busy === `a${p.id}`} onPress={() => run(`a${p.id}`, () => answerFollowRequest(p.id, true))} />
                <Button label={t('social.decline')} variant="ghost" size="sm" loading={busy === `d${p.id}`} onPress={() => run(`d${p.id}`, () => answerFollowRequest(p.id, false))} />
              </>
            ))
          : tab === 'followers'
            ? list(view.graph.followers, t('social.noFollowers'), (p) =>
                live ? (
                  <Button
                    label={t('social.removeFollower')}
                    variant="ghost"
                    size="sm"
                    loading={busy === `r${p.id}`}
                    onPress={() => confirmDestructive(t('social.removeFollowerTitle', { name: p.name }), t('social.removeFollowerBody'), t('social.removeFollower'), t('common.cancel'), () => run(`r${p.id}`, () => removeFollower(p.id)))}
                  />
                ) : (
                  <FollowButton person={p} mode={mode} />
                ),
              )
            : list([...view.graph.following, ...view.graph.requested], t('social.noFollowing'), (p) => <FollowButton person={p} mode={mode} />)}

        {live ? (
          showBlocked ? (
            <View style={{ gap: 10, marginTop: 12 }}>
              <Txt variant="subheading">{t('social.blocked')}</Txt>
              <Blocked onChange={() => void refreshSocial()} />
            </View>
          ) : (
            <Button label={t('social.showBlocked')} icon="block" variant="ghost" size="sm" onPress={() => setShowBlocked(true)} style={{ alignSelf: 'flex-start', marginTop: 12 }} />
          )
        ) : null}
      </ScrollView>
    </View>
  );
}

function Blocked({ onChange }: { onChange: () => void }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const [state, setState] = useState<{ people: BlockedPerson[]; failed: boolean } | null>(null);
  const [nonce, setNonce] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    listBlocked().then(
      (people) => alive && setState({ people, failed: false }),
      () => alive && setState({ people: [], failed: true }),
    );
    return () => {
      alive = false;
    };
  }, [nonce]);

  if (!state) return <ActivityIndicator color={colors.accent} />;
  if (state.failed) return <EmptyState icon="cloudOff" message={t('social.loadFailed')} action={t('social.retry')} onAction={() => setNonce((n) => n + 1)} />;
  if (state.people.length === 0) return <EmptyState icon="block" message={t('social.noBlocked')} />;

  return (
    <View style={{ gap: 6 }}>
      {state.people.map((p) => (
        <PersonRow
          key={p.id}
          person={{ ...p, name: p.name || p.handle || '?' }}
          onPress={() => {}}
          right={
            <Button
              label={t('social.unblock')}
              variant="secondary"
              size="sm"
              loading={busy === p.id}
              onPress={() => {
                setBusy(p.id);
                unblock(p.id)
                  .then(() => {
                    toast(t('social.unblockedToast', { name: p.name || p.handle }));
                    setState((s) => (s ? { ...s, people: s.people.filter((x) => x.id !== p.id) } : s));
                    onChange();
                  })
                  .catch(() => toast(t('social.failed')))
                  .finally(() => setBusy(null));
              }}
            />
          }
        />
      ))}
    </View>
  );
}
