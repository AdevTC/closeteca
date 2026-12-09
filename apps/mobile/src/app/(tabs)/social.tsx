import { formatSize, type Garment } from '@vaultrobe/core';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';

import { FitBadge } from '@/components/fit-badge';
import { GarmentArt } from '@/components/garment-art';
import { OutfitFlatlay } from '@/components/outfit-flatlay';
import { Avatar } from '@/components/ui/bits';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { Segmented } from '@/components/ui/segmented';
import { Txt } from '@/components/ui/text';
import { formatMoney } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { socialData } from '@/lib/social';
import { useVault } from '@/lib/store';
import { useTheme } from '@/lib/theme';

type Tab = 'friends' | 'market';

export default function SocialScreen() {
  const { t, locale } = useI18n();
  const { colors, radii } = useTheme();
  const { width } = useWindowDimensions();
  const [tab, setTab] = useState<Tab>('friends');
  const following = useVault((s) => s.following);
  const { friends, listings } = socialData();
  const contentWidth = Math.min(width, 560) - 40;
  const half = (contentWidth - 14) / 2;

  return (
    <Screen title={t('social.title')}>
      <View style={{ marginTop: -8 }}>
        <Segmented<Tab>
          value={tab}
          onChange={setTab}
          options={[
            { value: 'friends', label: t('social.segmentFriends') },
            { value: 'market', label: t('social.segmentMarket'), count: listings.length },
          ]}
        />
      </View>

      {tab === 'friends' ? (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 18, paddingHorizontal: 20 }}>
            {friends.map((f) => (
              <Pressable key={f.id} accessibilityRole="button" accessibilityLabel={f.name} onPress={() => router.push({ pathname: '/friend/[id]', params: { id: f.id } })} style={styles.story}>
                <View style={[styles.ring, { borderColor: following.includes(f.id) ? colors.accent : colors.line }]}>
                  <Avatar name={f.name} hue={f.avatarHue} size={58} />
                </View>
                <Txt variant="caption" style={{ color: colors.text }}>
                  {f.name}
                </Txt>
              </Pressable>
            ))}
          </ScrollView>

          {friends.map((f) => {
            const worn = f.wornToday.map((id) => f.closet.find((g) => g.id === id)).filter((g): g is Garment => !!g);
            return (
              <View key={f.id} style={[styles.post, { backgroundColor: colors.surface, borderRadius: radii.sheet }]}>
                <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/friend/[id]', params: { id: f.id } })} style={styles.postHead}>
                  <Avatar name={f.name} hue={f.avatarHue} />
                  <View style={{ flex: 1 }}>
                    <Txt variant="bodyStrong">{f.name}</Txt>
                    <Txt variant="caption">
                      @{f.handle}, {t(`style.${f.styleKey}`).toLowerCase()}
                    </Txt>
                  </View>
                  <Icon name="chevron" size={18} color={colors.textMuted} />
                </Pressable>
                <Txt variant="label" color="textMuted">
                  {t('social.wornToday')}
                </Txt>
                <OutfitFlatlay garments={worn} width={contentWidth - 28} interactive={false} />
                <View style={{ gap: 8 }}>
                  {worn.map((g) => (
                    <View key={g.id} style={styles.wornRow}>
                      <Txt variant="label" style={{ flex: 1 }} numberOfLines={1}>
                        {g.name}
                      </Txt>
                      <Button label={t('social.askWhere')} icon="question" variant="ghost" size="sm" onPress={() => router.push({ pathname: '/ask/[id]', params: { id: g.id } })} />
                    </View>
                  ))}
                </View>
              </View>
            );
          })}
        </>
      ) : (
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
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  story: { alignItems: 'center', gap: 6 },
  ring: { padding: 3, borderRadius: 40, borderWidth: 2 },
  post: { padding: 14, gap: 12 },
  postHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  wornRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, rowGap: 24 },
  listingStage: { alignItems: 'center', justifyContent: 'center' },
  price: { position: 'absolute', bottom: 8, left: 8, paddingHorizontal: 10, paddingVertical: 4 },
});
