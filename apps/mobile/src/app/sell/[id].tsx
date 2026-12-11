import { conditionFor, FEATURES, indexWears, listingDraft, parsePrice, suggestedPrice, type Condition, type Garment, type Translate } from '@closeteca/core';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GarmentArt } from '@/components/garment-art';
import { EmptyState, Field } from '@/components/ui/bits';
import { Button } from '@/components/ui/button';
import { ModalHeader } from '@/components/ui/screen';
import { Segmented } from '@/components/ui/segmented';
import { Txt } from '@/components/ui/text';
import { toast } from '@/lib/feedback';
import { formatMoney, localToday } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { goBack } from '@/lib/nav';
import { shareText } from '@/lib/share';
import { shareViewImage } from '@/lib/share-image';
import { useCloset, useGarment } from '@/lib/store';
import { useTheme } from '@/lib/theme';

/** The ad to sell a garment on a second-hand app: written for you, editable, shared in a tap. */
export default function SellScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const garment = useGarment(id);
  const sold = useCloset((s) => s.retired.some((g) => g.id === id));
  const logs = useCloset((s) => s.wearLogs);
  const wears = useMemo(() => indexWears(logs).count.get(id) ?? 0, [logs, id]);
  const { t } = useI18n();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  // Marked as sold from here: the ad has done its job.
  useEffect(() => {
    if (sold) goBack('/closet');
  }, [sold]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40, gap: 20 }}>
        <ModalHeader mode="back" />
        {garment ? <SellForm key={garment.id} garment={garment} wears={wears} /> : <EmptyState icon="closet" message={t('closet.noResults')} />}
      </ScrollView>
    </View>
  );
}

function SellForm({ garment, wears }: { garment: Garment; wears: number }) {
  const { t, locale } = useI18n();
  const { colors, radii } = useTheme();
  const { width } = useWindowDimensions();
  const stage = useRef<ComponentRef<typeof View>>(null);
  const today = localToday();
  const tr: Translate = (key, vars) => String(t(key as never, vars as never));
  const first = listingDraft(garment, wears, today, tr);

  const [condition, setCondition] = useState<Condition>(conditionFor(wears));
  const [title, setTitle] = useState(first.title);
  const [description, setDescription] = useState(first.description);
  const [edited, setEdited] = useState(false);
  const [price, setPrice] = useState(first.price ? String(first.price.high) : '');
  const [priceEdited, setPriceEdited] = useState(false);
  const currency = first.price?.currency ?? garment.purchase?.currency ?? 'EUR';
  const contentWidth = Math.min(width, 560) - 40;

  const chooseCondition = (next: Condition) => {
    setCondition(next);
    // What you haven't touched follows the condition: the description and the price.
    const draft = listingDraft(garment, wears, today, tr, next);
    if (!edited) setDescription(draft.description);
    if (!priceEdited && draft.price) setPrice(String(draft.price.high));
  };

  const ad = () => {
    const amount = parsePrice(price);
    return [title.trim(), description.trim(), amount !== undefined ? t('sell.priceLine', { price: formatMoney(amount, locale, currency) }) : ''].filter(Boolean).join('\n\n');
  };

  const suggested = suggestedPrice(garment, wears, today, condition);
  const range = suggested ? `${formatMoney(suggested.low, locale, currency)}–${formatMoney(suggested.high, locale, currency)}` : null;

  return (
    <>
      <View style={{ gap: 6 }}>
        <Txt variant="title">{t('sell.title')}</Txt>
        <Txt color="textMuted">{t('sell.body')}</Txt>
      </View>

      <View ref={stage} collapsable={false} style={[styles.stage, { height: contentWidth * 0.75, borderRadius: radii.sheet, backgroundColor: colors.garmentStage }]}>
        <GarmentArt garment={garment} size={contentWidth * 0.6} />
      </View>
      {/* Only a real cut-out goes out as the ad's photo; a drawing would mislead a buyer. */}
      {garment.imageUri && Platform.OS !== 'web' ? (
        <Button
          label={t('sell.sharePhoto')}
          icon="gallery"
          variant="secondary"
          onPress={() => void shareViewImage(stage, garment.name).catch(() => toast(t('social.failed')))}
        />
      ) : null}

      <View style={{ gap: 10 }}>
        <Txt variant="bodyStrong">{t('sell.conditionLabel')}</Txt>
        <Segmented<Condition>
          value={condition}
          onChange={chooseCondition}
          options={[
            { value: 'new', label: t('sell.conditionNew') },
            { value: 'like_new', label: t('sell.conditionLikeNew') },
            { value: 'good', label: t('sell.conditionGood') },
          ]}
        />
      </View>

      <View style={{ gap: 8 }}>
        <Txt variant="bodyStrong">{t('sell.titleLabel')}</Txt>
        <Field value={title} onChangeText={setTitle} accessibilityLabel={t('sell.titleLabel')} />
      </View>

      <View style={{ gap: 8 }}>
        <Txt variant="bodyStrong">{t('sell.descriptionLabel')}</Txt>
        <Field
          value={description}
          onChangeText={(text) => {
            setDescription(text);
            setEdited(true);
          }}
          multiline
          style={{ minHeight: 132, textAlignVertical: 'top' }}
          accessibilityLabel={t('sell.descriptionLabel')}
        />
      </View>

      <View style={{ gap: 8 }}>
        <Txt variant="bodyStrong">{t('sell.priceLabel')}</Txt>
        <Field
          icon="tag"
          value={price}
          onChangeText={(text) => {
            setPrice(text);
            setPriceEdited(true);
          }}
          keyboardType="decimal-pad" inputMode="decimal" accessibilityLabel={t('sell.priceLabel')} />
        <Txt variant="caption" color="textMuted">
          {range ? t('sell.priceHint', { range }) : t('sell.priceUnknown')}
        </Txt>
      </View>

      <View style={{ gap: 10 }}>
        <Button label={t('sell.share')} icon="share" size="lg" onPress={() => void shareText(ad(), t('sell.copied'))} />
        <Button
          label={t('sell.sold')}
          icon="check"
          variant="secondary"
          onPress={() => router.push({ pathname: '/leave/[id]', params: { id: garment.id, reason: 'sold', price } })}
        />
        {FEATURES.marketplace ? <Button label={t('sell.inApp')} icon="tag" variant="brass" onPress={() => toast(t('social.sellerNote'))} /> : null}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  stage: { alignItems: 'center', justifyContent: 'center' },
});
