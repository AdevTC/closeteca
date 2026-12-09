import { computeStyleDNA } from '@vaultrobe/core';
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GarmentTile } from '@/components/garment-tile';
import { Avatar, EmptyState } from '@/components/ui/bits';
import { Button } from '@/components/ui/button';
import { ModalHeader } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { useI18n } from '@/lib/i18n';
import { findFriend } from '@/lib/social';
import { useVault } from '@/lib/store';
import { useTheme } from '@/lib/theme';

export default function FriendScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const friend = findFriend(id);
  const { t } = useI18n();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const following = useVault((s) => s.following.includes(id ?? ''));
  const toggleFollow = useVault((s) => s.toggleFollow);
  const contentWidth = Math.min(width, 560) - 40;
  const tile = (contentWidth - 14) / 2;

  if (!friend) {
    return (
      <View style={{ flex: 1, padding: 20, paddingTop: insets.top + 12, backgroundColor: colors.bg }}>
        <ModalHeader mode="back" />
        <EmptyState icon="social" message={t('closet.noResults')} />
      </View>
    );
  }
  const dna = computeStyleDNA(friend.closet);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40, gap: 24 }}>
        <ModalHeader mode="back" />
        <View style={styles.head}>
          <Avatar name={friend.name} hue={friend.avatarHue} size={76} />
          <View style={{ flex: 1, gap: 4 }}>
            <Txt variant="title">{friend.name}</Txt>
            <Txt variant="label" color="textMuted">
              @{friend.handle}, {t(`style.${dna.primary}`).toLowerCase()}
            </Txt>
          </View>
        </View>
        <Button label={following ? t('social.following') : t('social.follow')} icon={following ? 'check' : 'plus'} variant={following ? 'secondary' : 'primary'} onPress={() => toggleFollow(friend.id)} />
        <Txt variant="heading">{t('social.closetOf', { name: friend.name })}</Txt>
        <View style={styles.grid}>
          {friend.closet.map((g) => (
            <View key={g.id} style={{ width: tile, gap: 8 }}>
              <GarmentTile garment={g} width={tile} showStatus={false} onPress={() => router.push({ pathname: '/ask/[id]', params: { id: g.id } })} subtitle={g.purchase?.store ? t('social.boughtAt', { store: g.purchase.store }) : undefined} />
              {g.purchase?.url ? (
                <Button label={t('garment.openLink')} icon="link" variant="ghost" size="sm" onPress={() => void WebBrowser.openBrowserAsync(g.purchase!.url!)} />
              ) : (
                <Button label={t('social.askWhere')} icon="question" variant="ghost" size="sm" onPress={() => router.push({ pathname: '/ask/[id]', params: { id: g.id } })} />
              )}
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, rowGap: 22 },
});
