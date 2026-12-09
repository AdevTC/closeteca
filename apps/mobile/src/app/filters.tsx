import { CATEGORIES, familyDef, facetValues, filterGarments, type GarmentStatus, type Season, type SortKey } from '@closeteca/core';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { ModalHeader } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { SEGMENT_STATUSES, useClosetFilters } from '@/lib/closet-filters';
import { useI18n } from '@/lib/i18n';
import { useCloset } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { goBack } from '@/lib/nav';

const SORTS: Array<{ key: SortKey; label: 'closet.sortRecent' | 'closet.sortOldest' | 'closet.sortPriceDesc' | 'closet.sortPriceAsc' | 'closet.sortMostWorn' | 'closet.sortLeastWorn' | 'closet.sortCostPerWear' | 'closet.sortSize' }> = [
  { key: 'recent', label: 'closet.sortRecent' },
  { key: 'oldest', label: 'closet.sortOldest' },
  { key: 'priceDesc', label: 'closet.sortPriceDesc' },
  { key: 'priceAsc', label: 'closet.sortPriceAsc' },
  { key: 'mostWorn', label: 'closet.sortMostWorn' },
  { key: 'leastWorn', label: 'closet.sortLeastWorn' },
  { key: 'costPerWear', label: 'closet.sortCostPerWear' },
  { key: 'size', label: 'closet.sortSize' },
];

const PRICE_BANDS: Array<{ min?: number; max?: number }> = [{ max: 20 }, { min: 20, max: 50 }, { min: 50, max: 100 }, { min: 100 }];
const AGE_BANDS: Array<{ label: 'closet.ageNew' | 'closet.ageYear' | 'closet.ageOld' | 'closet.ageVeryOld'; newer?: number; older?: number }> = [
  { label: 'closet.ageNew', newer: 1 },
  { label: 'closet.ageYear', newer: 12 },
  { label: 'closet.ageOld', older: 12 },
  { label: 'closet.ageVeryOld', older: 36 },
];
const STATUSES: GarmentStatus[] = ['available', 'worn', 'basket', 'washing', 'ironing', 'lent', 'tailor', 'stored'];
const SEASONS: Season[] = ['spring', 'summer', 'autumn', 'winter'];

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <Txt variant="bodyStrong">{title}</Txt>
      <View style={styles.wrap}>{children}</View>
    </View>
  );
}

export default function FiltersSheet() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const garments = useCloset((s) => s.garments);
  const { filter, sort, segment, setFilter, setSort, toggle, reset } = useClosetFilters();
  const facets = facetValues(garments);
  const present = new Set(garments.map((g) => g.category));
  const count = filterGarments(garments, { ...filter, statuses: filter.statuses ?? SEGMENT_STATUSES[segment] }).length;

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <View style={{ paddingHorizontal: 20, paddingTop: 16 }}>
        <ModalHeader title={t('common.filters')} right={<Txt variant="label" style={{ color: colors.accent }} onPress={reset}>{t('common.clear')}</Txt>} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 24, paddingBottom: 120 }}>
        <Group title={t('common.sort')}>
          {SORTS.map((s) => (
            <Chip key={s.key} label={t(s.label)} selected={sort === s.key} onPress={() => setSort(s.key)} />
          ))}
        </Group>
        <Group title={t('closet.filterCategory')}>
          {CATEGORIES.filter((c) => present.has(c.id)).map((c) => (
            <Chip key={c.id} label={t(`category.${c.id}`)} selected={filter.categories?.includes(c.id)} onPress={() => toggle('categories', c.id)} />
          ))}
        </Group>
        <Group title={t('closet.filterColor')}>
          {facets.colors.map((c) => (
            <Chip key={c} label={t(`color.${c}`)} swatch={familyDef(c).hex} selected={filter.colors?.includes(c)} onPress={() => toggle('colors', c)} />
          ))}
        </Group>
        <Group title={t('closet.filterSize')}>
          {facets.sizes.map((s) => (
            <Chip key={s} label={s} selected={filter.sizes?.includes(s)} onPress={() => toggle('sizes', s)} />
          ))}
        </Group>
        <Group title={t('closet.filterPrice')}>
          {PRICE_BANDS.map((b) => {
            const selected = filter.priceMin === b.min && filter.priceMax === b.max;
            const label = b.max === undefined ? t('closet.priceOver', { value: b.min }) : b.min === undefined ? t('closet.priceUnder', { value: b.max }) : `${b.min}–${b.max} €`;
            return <Chip key={label} label={label} selected={selected} onPress={() => setFilter(selected ? { priceMin: undefined, priceMax: undefined } : { priceMin: b.min, priceMax: b.max })} />;
          })}
        </Group>
        <Group title={t('closet.filterAge')}>
          {AGE_BANDS.map((b) => {
            const selected = filter.newerThanMonths === b.newer && filter.olderThanMonths === b.older;
            return (
              <Chip
                key={b.label}
                label={t(b.label)}
                selected={selected}
                onPress={() => setFilter(selected ? { newerThanMonths: undefined, olderThanMonths: undefined } : { newerThanMonths: b.newer, olderThanMonths: b.older })}
              />
            );
          })}
        </Group>
        <Group title={t('closet.filterStatus')}>
          {STATUSES.map((s) => (
            <Chip key={s} label={t(`status.${s}`)} selected={filter.statuses?.includes(s)} onPress={() => toggle('statuses', s)} />
          ))}
        </Group>
        <Group title={t('closet.filterSeason')}>
          {SEASONS.map((s) => (
            <Chip key={s} label={t(`season.${s}`)} selected={filter.seasons?.includes(s)} onPress={() => toggle('seasons', s)} />
          ))}
        </Group>
        <Group title={t('closet.filterBrand')}>
          {facets.brands.map((b) => (
            <Chip key={b} label={b} selected={filter.brands?.includes(b)} onPress={() => toggle('brands', b)} />
          ))}
        </Group>
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + 16, backgroundColor: colors.surface, borderColor: colors.line }]}>
        <Button label={t('closet.showResults', { count })} size="lg" onPress={() => goBack('/closet')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
});
