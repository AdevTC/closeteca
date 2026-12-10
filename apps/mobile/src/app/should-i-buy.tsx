import {
  candidateGarment,
  CATEGORIES,
  checkPurchase,
  COLOR_FAMILIES,
  computeStyleDNA,
  familyDef,
  garmentRoom,
  midSentence,
  newId,
  type CategoryId,
  type ColorFamily,
  type Garment,
  type PurchaseCheck,
  type PurchaseVerdict,
} from '@closeteca/core';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GarmentArt } from '@/components/garment-art';
import { GarmentTile } from '@/components/garment-tile';
import { OutfitFlatlay } from '@/components/outfit-flatlay';
import { Field } from '@/components/ui/bits';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Icon } from '@/components/ui/icon';
import { ModalHeader, Section } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { haptic, toast } from '@/lib/feedback';
import { formatMoney, localToday } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import type { IconName } from '@/lib/icons';
import { offeredCandidate } from '@/lib/purchase-candidate';
import { useCloset } from '@/lib/store';
import { useTheme } from '@/lib/theme';

const VERDICT_ICON: Record<PurchaseVerdict, IconName> = { go: 'check', think: 'question', skip: 'layers' };

/** Parses "39,95" or "39.95"; nothing, or nothing sensible, is no price. */
function parsePrice(text: string): number | undefined {
  const n = Number(text.replace(',', '.').trim());
  return text.trim() && Number.isFinite(n) && n >= 0 ? n : undefined;
}

/** Weighs a garment you don't own yet against your closet, from a shop link or described by hand. */
export default function ShouldIBuyScreen() {
  const { t, locale } = useI18n();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const describe = (k: CategoryId, f: ColorFamily) => {
    const name = t('purchase.name', { kind: midSentence(t(`category.${k}`), locale), colour: midSentence(t(`color.${f}`), locale) });
    return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
  };
  const { from } = useLocalSearchParams<{ from?: string }>();
  const [linked] = useState<Garment | null>(() => (from === 'link' ? offeredCandidate() : null));
  const [kind, setKind] = useState<CategoryId | null>(null);
  const [family, setFamily] = useState<ColorFamily | null>(null);
  const [price, setPrice] = useState('');

  const now = `${localToday()}T00:00:00.000Z`;
  // A shop that hides the price can still get one typed in.
  const typedPrice = parsePrice(price);
  const candidate: Garment | null = linked
    ? { ...linked, id: 'candidate', purchase: linked.purchase?.price !== undefined || typedPrice === undefined ? linked.purchase : { price: typedPrice, currency: 'EUR' } }
    : kind && family
      ? candidateGarment({ category: kind, color: { hex: familyDef(family).hex, family }, price: typedPrice, name: describe(kind, family) }, now)
      : null;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40, gap: 24 }}>
        <ModalHeader mode="back" />
        <View style={{ gap: 6 }}>
          <Txt variant="title">{t('purchase.title')}</Txt>
          <Txt color="textMuted">{t(linked ? 'purchase.linkedBody' : 'purchase.body')}</Txt>
        </View>

        {linked ? (
          <>
            <LinkedGarment garment={linked} />
            {linked.purchase?.price === undefined ? <PriceField value={price} onChange={setPrice} /> : null}
          </>
        ) : (
          <>
            <Section title={t('purchase.kind')}>
              <View style={styles.wrap}>
                {CATEGORIES.map((c) => (
                  <Chip key={c.id} label={t(`category.${c.id}`)} selected={kind === c.id} onPress={() => setKind(c.id)} />
                ))}
              </View>
            </Section>
            <Section title={t('purchase.colour')}>
              <View style={styles.wrap}>
                {COLOR_FAMILIES.filter((f) => f.id !== 'multi').map((f) => (
                  <Chip key={f.id} label={t(`color.${f.id}`)} swatch={f.hex} selected={family === f.id} onPress={() => setFamily(f.id)} />
                ))}
              </View>
            </Section>
            <PriceField value={price} onChange={setPrice} />
          </>
        )}

        {candidate ? <Verdict candidate={candidate} fromLink={!!linked} /> : <Txt color="textMuted">{t('purchase.pickBoth')}</Txt>}
      </ScrollView>
    </View>
  );
}

function PriceField({ value, onChange }: { value: string; onChange: (text: string) => void }) {
  const { t } = useI18n();
  return (
    <Section title={t('purchase.price')}>
      <Field value={value} onChangeText={onChange} keyboardType="decimal-pad" placeholder={t('purchase.pricePlaceholder')} icon="tag" accessibilityLabel={t('purchase.price')} />
    </Section>
  );
}

function LinkedGarment({ garment }: { garment: Garment }) {
  const { t, locale } = useI18n();
  const { colors, radii } = useTheme();
  const price = garment.purchase?.price;
  const details = [garment.brand, price === undefined ? undefined : formatMoney(price, locale, garment.purchase?.currency)].filter(Boolean).join(', ');
  return (
    <View style={[styles.linked, { backgroundColor: colors.surface, borderRadius: radii.tile }]}>
      <View style={[styles.stage, { backgroundColor: colors.garmentStage, borderRadius: radii.field }]}>
        <GarmentArt garment={garment} size={84} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt variant="bodyStrong" numberOfLines={2}>
          {garment.name || t(`category.${garment.category}`)}
        </Txt>
        {details ? (
          <Txt variant="label" color="textMuted">
            {details}
          </Txt>
        ) : null}
      </View>
    </View>
  );
}

function Verdict({ candidate, fromLink }: { candidate: Garment; fromLink: boolean }) {
  const { t, locale } = useI18n();
  const { colors, radii } = useTheme();
  const { width } = useWindowDimensions();
  const garments = useCloset((s) => s.garments);
  const logs = useCloset((s) => s.wearLogs);
  const room = useCloset((s) => garmentRoom(s.profile, s.garments.length));
  const addGarments = useCloset((s) => s.addGarments);
  const today = localToday();
  const check: PurchaseCheck = checkPurchase(candidate, garments, logs, today, { seed: 7, preferredStyles: [computeStyleDNA(garments).primary] });
  const byId = new Map([...garments, candidate].map((g) => [g.id, g]));
  const pick = (ids: string[]) => ids.map((id) => byId.get(id)).filter((g): g is Garment => !!g);
  const tone = check.verdict === 'go' ? colors.success : check.verdict === 'think' ? colors.brass : colors.accent;
  const flatlay = Math.min(width, 560) * 0.55;

  const bought = () => {
    const id = newId();
    addGarments([{ ...candidate, id, purchase: candidate.purchase ? { ...candidate.purchase, date: today } : undefined }]);
    haptic.success();
    toast(t('purchase.added'));
    router.replace({ pathname: '/garment/[id]', params: { id } });
  };

  return (
    <View style={{ gap: 24 }}>
      <View style={[styles.verdict, { borderColor: tone, borderRadius: radii.tile }]} accessible accessibilityLiveRegion="polite">
        <View style={styles.row}>
          <Icon name={VERDICT_ICON[check.verdict]} size={26} color={tone} />
          <Txt variant="heading" style={{ color: tone, flex: 1 }}>
            {t(`purchase.verdict.${check.verdict}`)}
          </Txt>
        </View>
        <Txt>{t(`purchase.verdictBody.${check.verdict}`)}</Txt>
        {check.fillsGap ? <Txt variant="bodyStrong">{t(`purchase.gaps.${check.fillsGap}`)}</Txt> : null}
      </View>

      {check.matches.length > 0 ? (
        <Section title={t('purchase.matchesTitle')}>
          {check.matches.map((m) => (
            <View key={m.slot} style={{ gap: 6 }}>
              <View style={styles.between}>
                <Txt variant="label">{t(`purchase.slots.${m.slot}`)}</Txt>
                <Txt variant="label" color="textMuted">
                  {t('purchase.matchCount', { count: m.count, total: m.total })}
                </Txt>
              </View>
              <View style={[styles.track, { backgroundColor: colors.surfaceHigh, borderRadius: radii.chip }]}>
                <View style={{ width: `${Math.max(2, (m.count / m.total) * 100)}%`, backgroundColor: tone, borderRadius: radii.chip }} />
              </View>
            </View>
          ))}
        </Section>
      ) : null}

      <Section title={t('purchase.similarTitle')}>
        <Txt color={check.similar.length ? 'text' : 'textMuted'}>{check.similar.length ? t('purchase.similar', { count: check.similar.length }) : t('purchase.noSimilar')}</Txt>
        {check.similar.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 12, paddingHorizontal: 20 }}>
            {pick(check.similar).map((g) => (
              <GarmentTile key={g.id} garment={g} width={120} showStatus={false} />
            ))}
          </ScrollView>
        ) : null}
      </Section>

      <Section title={t('purchase.wearsTitle')}>
        {check.wearsPerYear === null ? (
          <Txt color="textMuted">{t('purchase.noHistory')}</Txt>
        ) : (
          <View style={{ gap: 4 }}>
            <Txt>{check.wearsPerYear === 0 ? t('purchase.wearsNone') : t('purchase.wears', { count: check.wearsPerYear })}</Txt>
            {check.costPerWear !== undefined ? (
              <Txt variant="bodyStrong" color="brass">
                {t('purchase.costPerWear', { price: formatMoney(Math.round(check.costPerWear * 100) / 100, locale, candidate.purchase?.currency) })}
              </Txt>
            ) : null}
          </View>
        )}
      </Section>

      <Section title={t('purchase.outfitsTitle')}>
        {check.outfits.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 12, paddingHorizontal: 20 }}>
            {check.outfits.map((ids) => (
              <OutfitFlatlay key={ids.join()} garments={pick(ids)} width={flatlay} interactive={false} />
            ))}
          </ScrollView>
        ) : (
          <Txt color="textMuted">{t('purchase.noOutfits')}</Txt>
        )}
      </Section>

      {!fromLink && (room === null || room > 0) ? <Button label={t('purchase.bought')} icon="plus" variant="secondary" onPress={bought} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  linked: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12 },
  stage: { width: 96, height: 96, alignItems: 'center', justifyContent: 'center' },
  verdict: { borderWidth: 2, padding: 18, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  track: { height: 8, flexDirection: 'row', overflow: 'hidden' },
});
