import { followButton, followIntent, type FollowState, type SocialPerson } from '@closeteca/core';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { confirmDestructive, haptic, toast } from '@/lib/feedback';
import { useI18n } from '@/lib/i18n';
import { follow, unfollow, type SocialMode } from '@/lib/social';
import { useCloset } from '@/lib/store';

const LABEL = {
  follow: 'social.follow',
  followBack: 'social.followBack',
  request: 'social.request',
  requested: 'social.requested',
  following: 'social.following',
} as const;

/** Follow, request, cancel a request or unfollow (asks first). Demo mode toggles locally. */
export function FollowButton({ person, mode, size = 'sm', grow, onChange }: { person: SocialPerson; mode: SocialMode; size?: 'sm' | 'md'; grow?: boolean; onChange?: (next: FollowState) => void }) {
  const { t } = useI18n();
  const toggleFollow = useCloset((s) => s.toggleFollow);
  const [busy, setBusy] = useState(false);
  const state = followButton(person);
  const active = state === 'following' || state === 'requested';

  const run = (job: () => Promise<unknown>) => {
    setBusy(true);
    job()
      .catch(() => toast(t('social.failed')))
      .finally(() => setBusy(false));
  };

  const onPress = () => {
    const intent = followIntent(person);
    if (mode === 'demo') {
      toggleFollow(person.id);
      haptic.tap();
      return;
    }
    if (intent === 'unfollow') {
      confirmDestructive(t('social.unfollowTitle', { name: person.name }), t('social.unfollowBody'), t('social.unfollow'), t('common.cancel'), () => run(() => unfollow(person).then(() => onChange?.('none'))));
      return;
    }
    if (intent === 'cancelRequest') {
      run(() => unfollow(person).then(() => toast(t('social.requestCancelled'))));
      return;
    }
    run(() =>
      follow(person).then((result) => {
        haptic.success();
        toast(t(result === 'following' ? 'social.nowFollowing' : 'social.requestSent', { name: person.name }));
        onChange?.(result);
      }),
    );
  };

  return (
    <Button
      label={t(LABEL[state])}
      icon={state === 'following' ? 'check' : state === 'requested' ? 'clock' : 'plus'}
      variant={active ? 'secondary' : 'primary'}
      size={size}
      grow={grow}
      loading={busy}
      onPress={onPress}
    />
  );
}
