import { normalizeQuery, profileUrl, type SocialPerson } from '@closeteca/core';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FollowButton } from '@/components/social/follow-button';
import { PersonRow } from '@/components/social/person-row';
import { Field } from '@/components/ui/bits';
import { Button } from '@/components/ui/button';
import { ModalHeader } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { useI18n } from '@/lib/i18n';
import { shareLink } from '@/lib/share';
import { searchPeople, useSocial, useSocialMode } from '@/lib/social';
import { useCloset } from '@/lib/store';
import { useTheme } from '@/lib/theme';

type Found = { query: string; people: SocialPerson[]; failed: boolean };

/** Find people by name or @username. */
export default function SearchScreen() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const mode = useSocialMode();
  const handle = useCloset((s) => s.profile.handle);
  const demoFollowing = useCloset((s) => s.following);
  const relations = useSocial((s) => s.relations);
  const [text, setText] = useState('');
  const [found, setFound] = useState<Found | null>(null);
  const query = normalizeQuery(text);

  useEffect(() => {
    if (!query) return;
    let alive = true;
    const timer = setTimeout(() => {
      searchPeople(query, mode).then(
        (people) => alive && setFound({ query, people, failed: false }),
        () => alive && setFound({ query, people: [], failed: true }),
      );
    }, 300);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [query, mode]);

  const current = found?.query === query ? found : null;
  const people = (current?.people ?? []).map((p) => ({
    ...p,
    follow: mode === 'demo' ? (demoFollowing.includes(p.id) ? ('following' as const) : ('none' as const)) : (relations[p.id] ?? p.follow),
  }));

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 40, gap: 16 }}>
        <ModalHeader mode="back" title={t('social.search')} />
        <Field icon="search" value={text} onChangeText={setText} placeholder={t('social.searchPlaceholder')} autoFocus autoCapitalize="none" autoCorrect={false} returnKeyType="search" accessibilityLabel={t('social.searchPlaceholder')} />

        {!query ? (
          <Txt variant="label" color="textMuted">
            {t('social.searchHint')}
          </Txt>
        ) : !current ? (
          <ActivityIndicator color={colors.accent} />
        ) : current.failed ? (
          <Txt color="textMuted">{t('social.failed')}</Txt>
        ) : people.length === 0 ? (
          <View style={{ gap: 12 }}>
            <Txt color="textMuted">{t('social.noPeople')}</Txt>
            {mode === 'live' && handle ? (
              <Button label={t('social.shareProfile')} icon="share" variant="secondary" onPress={() => void shareLink(t('social.inviteMessage', { url: profileUrl(handle) }), profileUrl(handle))} style={{ alignSelf: 'flex-start' }} />
            ) : null}
          </View>
        ) : (
          <View style={{ gap: 6 }}>
            {people.map((p) => (
              <PersonRow key={p.id} person={p} isPrivate={p.isPrivate} right={<FollowButton person={p} mode={mode} />} />
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}
