import {
  CATEGORIES,
  COLOR_FAMILIES,
  familyDef,
  findDuplicate,
  formatSize,
  garmentRoom,
  midSentence,
  overflowing,
  productUrl,
  storeInText,
  storeName,
  type DuplicateMatch,
  type Garment,
} from '@closeteca/core';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, FadeOut, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GarmentArt } from '@/components/garment-art';
import { Card, EmptyState, Field } from '@/components/ui/bits';
import { Button, IconButton } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Icon } from '@/components/ui/icon';
import { Txt } from '@/components/ui/text';
import { ImportError, importLink, importOrder, scanPhoto, type ImportErrorCode, type ScanResult } from '@/lib/ai';
import { haptic, toast } from '@/lib/feedback';
import { heldOrder } from '@/lib/held-order';
import { useI18n } from '@/lib/i18n';
import { offerCandidate } from '@/lib/purchase-candidate';
import { useCloset } from '@/lib/store';
import { cutOutSubjects, type SubjectCutout } from '@/lib/subject-cutout';
import { useTheme } from '@/lib/theme';
import { formatMoney, timeSeed } from '@/lib/format';
import { goBack } from '@/lib/nav';

type Phase = 'analyzing' | 'review' | 'error';
const STEPS = ['scan.analyzing', 'scan.reading', 'scan.finishing'] as const;
const LINK_STEPS = ['importLink.reading', 'importLink.describing', 'importLink.cutting'] as const;
const ORDER_STEPS = ['importOrder.reading', 'importOrder.describing', 'importOrder.finishing'] as const;
const LINK_ERRORS = { not_clothing: 'importLink.notClothing', quota_exceeded: 'importLink.quota', failed: 'importLink.error' } as const satisfies Record<ImportErrorCode, string>;
const ORDER_ERRORS = { not_clothing: 'importOrder.notClothing', quota_exceeded: 'importLink.quota', failed: 'importOrder.error' } as const satisfies Record<ImportErrorCode, string>;

/** What is being read while a link or an order is imported: the shop, or the order. */
function Reading({ icon, title, caption }: { icon: 'link' | 'mail'; title: string; caption?: string }) {
  const { colors, radii } = useTheme();
  const pulse = useSharedValue(0.4);
  useEffect(() => {
    pulse.value = withRepeat(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }), -1, true);
  }, [pulse]);
  const glow = useAnimatedStyle(() => ({ opacity: pulse.value }));
  return (
    <View style={[styles.reading, { backgroundColor: colors.surface, borderRadius: radii.sheet }]}>
      <Animated.View style={[styles.readingIcon, { backgroundColor: colors.accentSoft, borderRadius: radii.field }, glow]}>
        <Icon name={icon} size={28} color={colors.accent} />
      </Animated.View>
      <Txt variant="heading">{title}</Txt>
      {caption ? (
        <Txt variant="caption" numberOfLines={1}>
          {caption}
        </Txt>
      ) : null}
    </View>
  );
}

/**
 * The photo while it's read, with a scan line. Where the phone can cut the clothes out itself
 * (Android with Google Play services), they replace the photo after a moment, over the garment
 * background, as a preview of what the scan will add.
 */
function ScanningPhoto({ uri, width }: { uri: string; width: number }) {
  const { colors, radii } = useTheme();
  const height = width * 1.2;
  const [cutout, setCutout] = useState<SubjectCutout | null>(null);
  const y = useSharedValue(0);
  useEffect(() => {
    y.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.quad) }), -1, true);
  }, [y]);
  useEffect(() => {
    let alive = true;
    void cutOutSubjects(uri).then((c) => {
      if (alive) setCutout(c);
    });
    return () => {
      alive = false;
    };
  }, [uri]);
  const line = useAnimatedStyle(() => ({ transform: [{ translateY: y.value * (height - 4) }] }));
  return (
    <View style={{ width, height, borderRadius: radii.sheet, overflow: 'hidden', backgroundColor: cutout ? colors.garmentStage : colors.surface }}>
      {cutout ? (
        <Animated.View entering={FadeIn.duration(450)} style={[StyleSheet.absoluteFill, styles.cutout]}>
          <Image source={{ uri: cutout.uri }} style={styles.cutoutImage} contentFit="contain" />
        </Animated.View>
      ) : (
        <Animated.View exiting={FadeOut.duration(350)} style={StyleSheet.absoluteFill}>
          <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(14,18,48,0.25)' }]} />
        </Animated.View>
      )}
      <Animated.View style={[styles.scanLine, { backgroundColor: colors.accent, shadowColor: colors.accent }, line]} />
    </View>
  );
}

export default function ScanReviewScreen() {
  const { uri, link, order } = useLocalSearchParams<{ uri?: string; link?: string; order?: string }>();
  // An order's text comes from the import sheet in memory: it's too long for the route.
  const [orderText] = useState(() => (order ? heldOrder() : ''));
  const linkUrl = link ? productUrl(link) : null;
  const [orderStore, setOrderStore] = useState(() => (orderText ? storeInText(orderText) : null));
  const store = linkUrl ? storeName(linkUrl) : (orderStore ?? '');
  const steps = link ? LINK_STEPS : order ? ORDER_STEPS : STEPS;
  const errors = order ? ORDER_ERRORS : LINK_ERRORS;
  const { t, locale } = useI18n();
  const { colors, radii } = useTheme();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const addGarments = useCloset((s) => s.addGarments);
  const closet = useCloset((s) => s.garments);
  const room = useCloset((s) => garmentRoom(s.profile, s.garments.length));
  // Back on this screen after the app was closed, an order's text is gone.
  const [phase, setPhase] = useState<Phase>(() => (order && !orderText ? 'error' : 'analyzing'));
  const [step, setStep] = useState(0);
  const [items, setItems] = useState<Garment[]>([]);
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<string | null>(null);
  const [demo, setDemo] = useState(false);
  const [partial, setPartial] = useState(false);
  const [failure, setFailure] = useState<ImportErrorCode>('failed');
  const [attempt, setAttempt] = useState(0);
  const contentWidth = Math.min(width, 560) - 40;

  useEffect(() => {
    if (!uri && !link && !order) return;
    if (order && !orderText) return;
    let alive = true;
    const timer = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 1100);
    const reading: Promise<ScanResult & { store?: string | null }> = uri ? scanPhoto(uri, timeSeed(1000), locale) : link ? importLink(link, locale) : importOrder(orderText, locale);
    reading
      .then((r) => {
        if (!alive) return;
        setItems(r.garments);
        if (r.store) setOrderStore(r.store);
        // What you clearly already have starts unticked (the card says why), and so does whatever
        // doesn't fit in a full free closet.
        const { garments: owned, profile } = useCloset.getState();
        const likely = new Set(r.garments.filter((g) => findDuplicate(g, owned)?.confidence === 'likely').map((g) => g.id));
        setExcluded(overflowing(r.garments, likely, garmentRoom(profile, owned.length)));
        setDemo(r.demo);
        setPartial(r.partial ?? false);
        setPhase('review');
        haptic.success();
      })
      .catch((e: unknown) => {
        if (!alive) return;
        setFailure(e instanceof ImportError ? e.code : 'failed');
        setPhase('error');
      })
      .finally(() => clearInterval(timer));
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [uri, link, order, orderText, attempt]);

  const update = (id: string, patch: Partial<Garment>) => setItems((list) => list.map((g) => (g.id === id ? { ...g, ...patch } : g)));
  const toggle = (id: string) =>
    setExcluded((set) => {
      const next = new Set(set);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const selected = items.filter((g) => !excluded.has(g.id));
  const duplicates = new Map<string, DuplicateMatch>();
  for (const g of items) {
    const match = findDuplicate(g, closet);
    if (match) duplicates.set(g.id, match);
  }
  const skipped = items.filter((g) => excluded.has(g.id) && duplicates.get(g.id)?.confidence === 'likely').length;
  // Shown while the free closet can't take everything that was found.
  const tight = room !== null && items.length - skipped > room;
  const tooMany = room !== null && selected.length > room;

  const confirm = () => {
    if (tooMany) return;
    addGarments(selected);
    haptic.success();
    toast(t('scan.added', { count: selected.length }));
    if (router.canDismiss()) router.dismissAll();
    router.navigate('/closet');
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 120, gap: 20 }}>
        <View style={styles.header}>
          <IconButton icon="close" label={t('scan.discard')} onPress={() => goBack('/scan')} />
        </View>

        {phase === 'analyzing' && (uri || linkUrl || orderText) ? (
          <Animated.View entering={FadeIn} style={{ gap: 20, alignItems: 'center' }}>
            {uri ? (
              <ScanningPhoto uri={uri} width={contentWidth} />
            ) : linkUrl ? (
              <Reading icon="link" title={store} caption={new URL(linkUrl).hostname.replace(/^www\d*\./, '')} />
            ) : (
              <Reading icon="mail" title={orderStore ? t('importOrder.title', { store: orderStore }) : t('importOrder.titleUnknown')} />
            )}
            <Txt variant="heading" align="center" accessibilityLiveRegion="polite">
              {t(steps[step]!, { store })}
            </Txt>
          </Animated.View>
        ) : null}

        {phase === 'error' ? (
          (link || order) && (failure === 'not_clothing' || (order && !orderText)) ? (
            <EmptyState icon={order ? 'mail' : 'link'} message={t(errors[failure])} action={t(order ? 'importOrder.another' : 'importLink.another')} onAction={() => router.replace('/import-link')} />
          ) : (link || order) && failure === 'quota_exceeded' ? (
            <EmptyState icon={order ? 'mail' : 'link'} message={t(errors[failure])} />
          ) : (
            <EmptyState icon={order ? 'mail' : link ? 'link' : 'scan'} message={t(link || order ? errors[failure] : 'scan.error')} action={t('common.retry')} onAction={() => {
              setPhase('analyzing');
              setStep(0);
              setAttempt((a) => a + 1);
            }} />
          )
        ) : null}

        {phase === 'review' ? (
          <>
            <View style={{ gap: 6 }}>
              <Txt variant="title">{t('scan.found', { count: items.length })}</Txt>
              <Txt color="textMuted">{t('scan.reviewHint')}</Txt>
              {skipped ? <Txt color="textMuted">{t('scan.skippedDuplicates', { count: skipped })}</Txt> : null}
            </View>
            {tight ? (
              <Card tone="brass">
                <Txt variant="label" accessibilityLiveRegion="polite">
                  {t('scan.overRoom', { count: room })}
                </Txt>
              </Card>
            ) : null}
            {demo || partial ? (
              <Card tone="brass">
                <Txt variant="label">{t(partial ? 'importLink.partial' : link ? 'importLink.demoNotice' : order ? 'importOrder.demoNotice' : 'scan.demoNotice', { store })}</Txt>
              </Card>
            ) : null}
            {items.map((g, i) => {
              const off = excluded.has(g.id);
              const open = editing === g.id;
              const duplicate = duplicates.get(g.id);
              return (
                <Animated.View key={g.id} entering={FadeInDown.delay(i * 140).springify().damping(15)}>
                  <View style={[styles.item, { backgroundColor: colors.surface, borderRadius: radii.tile }]}>
                    <Pressable accessibilityRole="button" accessibilityLabel={`${t('common.edit')} ${g.name}`} onPress={() => setEditing(open ? null : g.id)} style={styles.itemRow}>
                      <View style={[styles.thumb, { backgroundColor: colors.garmentStage, borderRadius: radii.field, opacity: off ? 0.45 : 1 }]}>
                        <GarmentArt garment={g} size={76} />
                      </View>
                      <View style={{ flex: 1, gap: 4, opacity: off ? 0.45 : 1 }}>
                        <Txt variant="bodyStrong" numberOfLines={1}>
                          {g.name}
                        </Txt>
                        <Txt variant="caption">
                          {t(`category.${g.category}`)}, {g.colors.map((c) => midSentence(t(`color.${c.family}`), locale)).join(' / ')}
                        </Txt>
                        {g.brand ? <Txt variant="caption">{g.brand}</Txt> : null}
                        {order && (g.size || g.purchase?.price !== undefined) ? (
                          <Txt variant="caption">
                            {[g.size ? t('importOrder.size', { size: formatSize(g.size) }) : '', g.purchase?.price !== undefined ? formatMoney(g.purchase.price, locale, g.purchase.currency) : '']
                              .filter(Boolean)
                              .join(', ')}
                          </Txt>
                        ) : null}
                      </View>
                      <Pressable
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: !off }}
                        accessibilityLabel={g.name}
                        hitSlop={10}
                        onPress={() => toggle(g.id)}
                        style={[styles.check, { backgroundColor: off ? 'transparent' : colors.accent, borderColor: off ? colors.textFaint : colors.accent }]}>
                        {!off ? <Icon name="check" size={16} color={colors.accentText} /> : null}
                      </Pressable>
                    </Pressable>
                    {duplicate ? (
                      <View style={[styles.duplicate, { backgroundColor: colors.brassSoft, borderRadius: radii.field }]}>
                        <View style={[styles.duplicateThumb, { backgroundColor: colors.garmentStage, borderRadius: radii.field }]}>
                          <GarmentArt garment={duplicate.garment} size={34} />
                        </View>
                        <Txt variant="caption" color="text" style={{ flex: 1 }}>
                          {t(duplicate.confidence === 'possible' ? 'scan.duplicatePossible' : off ? 'scan.duplicateLikely' : 'scan.duplicateKept', { name: duplicate.garment.name })}
                        </Txt>
                      </View>
                    ) : null}
                    {open ? (
                      <Animated.View entering={FadeIn} style={{ gap: 14, marginTop: 14 }}>
                        <Field value={g.name} onChangeText={(name) => update(g.id, { name })} placeholder={t('garment.name')} />
                        <Field value={g.brand ?? ''} onChangeText={(brand) => update(g.id, { brand: brand || undefined })} placeholder={t('garment.brand')} />
                        <Txt variant="label" color="textMuted">
                          {t('garment.category')}
                        </Txt>
                        <View style={styles.wrap}>
                          {CATEGORIES.map((c) => (
                            <Chip key={c.id} label={t(`category.${c.id}`)} selected={g.category === c.id} onPress={() => update(g.id, { category: c.id })} />
                          ))}
                        </View>
                        <Txt variant="label" color="textMuted">
                          {t('garment.color')}
                        </Txt>
                        <View style={styles.wrap}>
                          {COLOR_FAMILIES.filter((f) => f.id !== 'multi').map((f) => (
                            <Chip
                              key={f.id}
                              label={t(`color.${f.id}`)}
                              swatch={f.hex}
                              selected={g.colors[0]?.family === f.id}
                              onPress={() => update(g.id, { colors: [{ hex: familyDef(f.id).hex, family: f.id }, ...g.colors.slice(1)] })}
                            />
                          ))}
                        </View>
                      </Animated.View>
                    ) : null}
                  </View>
                </Animated.View>
              );
            })}
            {link && items[0] ? (
              <Card>
                <View style={{ gap: 4 }}>
                  <Txt variant="bodyStrong">{t('purchase.fromLinkTitle')}</Txt>
                  <Txt variant="label" color="textMuted">
                    {t('purchase.fromLinkBody')}
                  </Txt>
                </View>
                <Button
                  label={t('purchase.open')}
                  icon="bag"
                  variant="secondary"
                  onPress={() => {
                    offerCandidate(items[0]!);
                    router.push({ pathname: '/should-i-buy', params: { from: 'link' } });
                  }}
                />
              </Card>
            ) : null}
          </>
        ) : null}
      </ScrollView>

      {phase === 'review' ? (
        <View style={[styles.footer, { paddingBottom: insets.bottom + 16, backgroundColor: colors.bg, borderColor: colors.line }]}>
          {link || order ? (
            <Button label={t(order ? 'importOrder.another' : 'importLink.another')} variant="secondary" size="lg" onPress={() => router.replace('/import-link')} />
          ) : (
            <Button label={t('scan.retake')} variant="secondary" size="lg" onPress={() => router.replace('/camera')} />
          )}
          <Button label={t('scan.addAll', { count: selected.length })} icon="plus" size="lg" grow disabled={selected.length === 0 || tooMany} onPress={confirm} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row' },
  reading: { width: '100%', alignItems: 'center', gap: 10, paddingVertical: 36, paddingHorizontal: 20 },
  readingIcon: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  cutout: { padding: 24 },
  cutoutImage: { flex: 1 },
  scanLine: { position: 'absolute', left: 0, right: 0, height: 3, shadowOpacity: 0.9, shadowRadius: 12, shadowOffset: { width: 0, height: 0 } },
  item: { padding: 12 },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  thumb: { width: 88, height: 88, alignItems: 'center', justifyContent: 'center' },
  check: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  duplicate: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, padding: 8 },
  duplicateThumb: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
});
