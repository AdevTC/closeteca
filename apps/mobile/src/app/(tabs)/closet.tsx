import { activeFilterCount, filterGarments, indexWears, SLOT_ORDER, slotOf, sortGarments } from '@closeteca/core';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { GarmentTile } from '@/components/garment-tile';
import { Card, EmptyState, Field } from '@/components/ui/bits';
import { IconButton } from '@/components/ui/button';
import { Chip, ChipRow } from '@/components/ui/chip';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { Segmented } from '@/components/ui/segmented';
import { Txt } from '@/components/ui/text';
import { SEGMENT_STATUSES, useClosetFilters, type ClosetSegment } from '@/lib/closet-filters';
import { useI18n } from '@/lib/i18n';
import { useCloset } from '@/lib/store';
import { useTheme } from '@/lib/theme';

export default function ClosetScreen() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const garments = useCloset((s) => s.garments);
  const logs = useCloset((s) => s.wearLogs);
  const { filter, sort, segment, setFilter, setSegment, toggle } = useClosetFilters();

  const index = useMemo(() => indexWears(logs), [logs]);
  const results = useMemo(() => {
    const statuses = filter.statuses ?? SEGMENT_STATUSES[segment];
    return sortGarments(filterGarments(garments, { ...filter, statuses }), sort, index);
  }, [garments, filter, segment, sort, index]);

  const segmentCount = (s: ClosetSegment) => {
    const statuses = SEGMENT_STATUSES[s];
    return statuses ? garments.filter((g) => statuses.includes(g.status)).length : garments.length;
  };
  const slotsPresent = SLOT_ORDER.filter((slot) => garments.some((g) => slotOf(g.category) === slot));
  const badge = activeFilterCount({ ...filter, query: undefined, slots: undefined });

  const contentWidth = Math.min(width, 900) - 40;
  const columns = contentWidth > 640 ? 4 : contentWidth > 440 ? 3 : 2;
  const gap = 14;
  const tileWidth = (contentWidth - gap * (columns - 1)) / columns;

  return (
    <Screen
      title={t('closet.title')}
      subtitle={t('common.garments', { count: garments.length })}
      right={
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <IconButton icon="question" label={t('purchase.open')} onPress={() => router.push('/should-i-buy')} />
          <IconButton icon="filter" label={t('common.filters')} badge={badge || undefined} onPress={() => router.push('/filters')} />
        </View>
      }>
      <View style={{ gap: 14, marginTop: -8 }}>
        <Field icon="search" placeholder={t('closet.searchPlaceholder')} value={filter.query ?? ''} onChangeText={(query) => setFilter({ query: query || undefined })} returnKeyType="search" clearButtonMode="while-editing" />
        <Segmented<ClosetSegment>
          value={segment}
          onChange={setSegment}
          options={[
            { value: 'all', label: t('closet.segmentAll'), count: segmentCount('all') },
            { value: 'available', label: t('closet.segmentAvailable'), count: segmentCount('available') },
            { value: 'laundry', label: t('closet.segmentLaundry'), count: segmentCount('laundry') },
            { value: 'out', label: t('closet.segmentOut'), count: segmentCount('out') },
          ]}
        />
        <ChipRow>
          <Chip label={t('closet.segmentAll')} selected={!filter.slots?.length} onPress={() => setFilter({ slots: undefined })} />
          {slotsPresent.map((slot) => (
            <Chip key={slot} label={t(`slot.${slot}`)} selected={filter.slots?.includes(slot)} onPress={() => toggle('slots', slot)} />
          ))}
        </ChipRow>
      </View>

      {segment === 'laundry' ? (
        <Card onPress={() => router.push('/laundry')} tone="accent">
          <View style={styles.row}>
            <Icon name={{ ios: 'washer', md: 'local_laundry_service' }} color={colors.accent} />
            <Txt variant="bodyStrong" style={{ flex: 1 }}>
              {t('closet.laundryLink')}
            </Txt>
            <Icon name="chevron" size={18} color={colors.textMuted} />
          </View>
        </Card>
      ) : null}

      {garments.length === 0 ? (
        <EmptyState icon="scan" message={t('closet.empty')} action={t('closet.emptyAction')} onAction={() => router.push('/scan')} />
      ) : results.length === 0 ? (
        <EmptyState
          icon="filter"
          message={t('closet.noResults')}
          action={t('closet.clearFilters')}
          onAction={() => {
            useClosetFilters.getState().reset();
            setSegment('all');
            setFilter({ query: undefined, slots: undefined });
          }}
        />
      ) : (
        <View style={[styles.grid, { gap }]}>
          {results.map((g) => (
            <GarmentTile key={g.id} garment={g} width={tileWidth} />
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 22 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
