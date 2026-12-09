import { FEATURES, formatSize } from '@closeteca/core';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { FitBadge } from '@/components/fit-badge';
import { GarmentArt } from '@/components/garment-art';
import { EmptyState, Field } from '@/components/ui/bits';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { ModalHeader } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { haptic, toast } from '@/lib/feedback';
import { formatMoney } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { findFriend, findListing } from '@/lib/social';
import { useCloset } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { goBack } from '@/lib/nav';

export default function ListingSheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const listing = findListing(id);
  const { t, locale } = useI18n();
  const { colors, radii } = useTheme();
  const previous = useCloset((s) => s.offers.find((o) => o.listingId === id));
  const makeOffer = useCloset((s) => s.makeOffer);
  const [amount, setAmount] = useState(() => (listing ? String(Math.round(listing.price * 0.9)) : ''));

  // Old links land here while the marketplace is switched off.
  if (!FEATURES.marketplace) return <EmptyState icon="store" message={t('social.marketSoon')} />;
  if (!listing) return <EmptyState icon="tag" message={t('closet.noResults')} />;
  const seller = findFriend(listing.friendId);
  const value = Number(amount.replace(',', '.'));
  const valid = Number.isFinite(value) && value > 0;

  const send = () => {
    makeOffer({ listingId: listing.id, amount: value, date: new Date().toISOString() });
    haptic.success();
    toast(t('social.offerSent', { price: formatMoney(value, locale), name: seller?.name ?? '' }));
    goBack('/social');
  };

  return (
    <ScrollView style={{ backgroundColor: colors.surface }} contentContainerStyle={{ padding: 20, gap: 18 }}>
      <ModalHeader title={t('social.offerTitle')} />
      <View style={[styles.stage, { backgroundColor: colors.garmentStage, borderRadius: radii.tile }]}>
        <GarmentArt garment={listing.garment} size={180} />
      </View>
      <View style={{ gap: 6 }}>
        <Txt variant="heading">{listing.garment.name}</Txt>
        <Txt color="textMuted">
          {[listing.garment.brand, formatSize(listing.garment.size), t('social.condition', { value: t(listing.condition === 'likeNew' ? 'social.conditionLikeNew' : 'social.conditionGood') })].filter(Boolean).join(', ')}
        </Txt>
        <Txt variant="bodyStrong">{t('social.askingPrice', { price: formatMoney(listing.price, locale) })}</Txt>
        <FitBadge garment={listing.garment} />
      </View>
      <Field value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0" icon="tag" accessibilityLabel={t('social.makeOffer')} />
      <View style={styles.quick}>
        {[0.9, 0.8, 0.7].map((f) => {
          const v = Math.round(listing.price * f);
          return <Chip key={f} label={`${formatMoney(v, locale)} (−${Math.round((1 - f) * 100)} %)`} selected={value === v} onPress={() => setAmount(String(v))} />;
        })}
      </View>
      {previous ? <Txt variant="label" color="textMuted">{t('social.offerSent', { price: formatMoney(previous.amount, locale), name: seller?.name ?? '' })}</Txt> : null}
      <Button label={t('social.sendOffer')} icon="send" size="lg" disabled={!valid} onPress={send} />
      <Txt variant="caption" align="center">
        {t('social.sellerNote')}
      </Txt>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  stage: { height: 220, alignItems: 'center', justifyContent: 'center' },
  quick: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
