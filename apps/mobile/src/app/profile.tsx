import { ARCHETYPES, colorDistribution, computeStyleDNA, familyDef, FEATURES, formatSize, indexWears, LOCALE_NAMES, LOCALES, mostWorn, utilisation, wardrobeValue, wearStreak, wrappedYear } from '@closeteca/core';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AccountSection, PrivacySection } from '@/components/account-section';
import { GarmentTile } from '@/components/garment-tile';
import { ModerationEntry } from '@/components/moderation/entry';
import { NotificationsSection } from '@/components/notifications-section';
import { Avatar, Card } from '@/components/ui/bits';
import { Chip } from '@/components/ui/chip';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { ModalHeader, Section } from '@/components/ui/screen';
import { Segmented } from '@/components/ui/segmented';
import { Txt } from '@/components/ui/text';
import { WidgetSection } from '@/components/widget-section';
import { confirmDestructive, toast } from '@/lib/feedback';
import { formatMoney, localToday } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { openLegal, openWeatherCredit } from '@/lib/legal';
import { useCloset, useRetired, type ThemePreference } from '@/lib/store';
import { useTheme } from '@/lib/theme';

export default function ProfileScreen() {
  const { t, locale } = useI18n();
  const { colors, radii } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const garments = useCloset((s) => s.garments);
  const retired = useRetired();
  const logs = useCloset((s) => s.wearLogs);
  const profile = useCloset((s) => s.profile);
  const settings = useCloset((s) => s.settings);
  const signedIn = useCloset((s) => s.account !== null);
  const { setTheme, setLanguage, resetDemo } = useCloset.getState();

  const today = localToday();
  const index = indexWears(logs);
  const dna = computeStyleDNA(garments);
  const ranked = [...ARCHETYPES].sort((a, b) => dna.scores[b] - dna.scores[a]).slice(0, 4);
  const palette = colorDistribution(garments).slice(0, 8);
  const top = mostWorn(garments, index, 6);
  const contentWidth = Math.min(width, 560) - 40;

  const stats: Array<[string, string]> = [
    [t('profile.statItems'), String(garments.length)],
    [t('profile.statValue'), formatMoney(Math.round(wardrobeValue(garments)), locale)],
    [t('profile.statUse'), `${Math.round(utilisation(garments, index, today) * 100)} %`],
    [t('profile.statStreak'), t('common.days', { count: wearStreak(logs, today) })],
  ];

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40, gap: 28 }}>
        <ModalHeader mode="back" />
        <View style={styles.head}>
          <Avatar name={profile.name} hue={profile.avatarHue} size={76} />
          <View style={{ flex: 1, gap: 2 }}>
            <Txt variant="title">{profile.name}</Txt>
            <Txt variant="label" color="textMuted">
              @{profile.handle}
              {profile.city ? `, ${profile.city}` : ''}
            </Txt>
          </View>
        </View>

        <View style={[styles.dna, { backgroundColor: colors.surface, borderRadius: radii.sheet }]}>
          <Txt variant="label" color="textMuted">
            {t('profile.dnaTitle')}
          </Txt>
          <Txt variant="display" style={{ color: colors.accent }}>
            {t(`style.${dna.primary}`)}
          </Txt>
          <Txt>{t(`styleDescription.${dna.primary}`)}</Txt>
          <View style={{ gap: 10, marginTop: 6 }}>
            {ranked.map((a) => (
              <View key={a} style={{ gap: 4 }}>
                <View style={styles.between}>
                  <Txt variant="label">{t(`style.${a}`)}</Txt>
                  <Txt variant="label" color="textMuted">
                    {Math.round(dna.scores[a] * 100)} %
                  </Txt>
                </View>
                <View style={[styles.track, { backgroundColor: colors.surfaceHigh }]}>
                  <View style={[styles.fill, { width: `${Math.max(3, dna.scores[a] * 100)}%`, backgroundColor: a === dna.primary ? colors.accent : colors.textFaint }]} />
                </View>
              </View>
            ))}
          </View>
          <Txt variant="caption">{t('profile.dnaBody')}</Txt>
        </View>

        <Section title={t('profile.statsTitle')} action={t('common.seeAll')} onAction={() => router.push('/stats')}>
          <View style={styles.stats}>
            {stats.map(([label, value]) => (
              <View key={label} style={[styles.stat, { width: (contentWidth - 12) / 2, backgroundColor: colors.surface, borderRadius: radii.tile }]}>
                <Txt variant="number">{value}</Txt>
                <Txt variant="caption">{label}</Txt>
              </View>
            ))}
          </View>
        </Section>

        {garments.length > 0 ? (
          <Card onPress={() => router.push('/wrapped')}>
            <View style={styles.between}>
              <Txt variant="heading" style={{ flex: 1 }}>
                {t('wrapped.title', { year: wrappedYear(today) })}
              </Txt>
              <Icon name="chevron" size={18} color={colors.textMuted} />
            </View>
            <Txt color="textMuted">{t('wrapped.entryBody')}</Txt>
          </Card>
        ) : null}

        {garments.length > 0 ? (
          <Card onPress={() => router.push('/diary')}>
            <View style={styles.between}>
              <Txt variant="heading" style={{ flex: 1 }}>
                {t('diary.title')}
              </Txt>
              <Icon name="chevron" size={18} color={colors.textMuted} />
            </View>
            <Txt color="textMuted">{t('diary.entryBody')}</Txt>
          </Card>
        ) : null}

        {retired.length > 0 ? (
          <Card onPress={() => router.push('/exits')}>
            <View style={styles.between}>
              <Txt variant="heading" style={{ flex: 1 }}>
                {t('exit.historyTitle')}
              </Txt>
              <Txt variant="label" color="textMuted">
                {t('common.garments', { count: retired.length })}
              </Txt>
              <Icon name="chevron" size={18} color={colors.textMuted} />
            </View>
          </Card>
        ) : null}

        <Section title={t('profile.palette')}>
          <View style={[styles.paletteBar, { borderRadius: radii.small }]}>
            {palette.map((p) => (
              <View key={p.family} style={{ flex: p.share, backgroundColor: familyDef(p.family).hex }} />
            ))}
          </View>
          <View style={styles.legend}>
            {palette.map((p) => (
              <View key={p.family} style={styles.legendItem}>
                <View style={[styles.swatch, { backgroundColor: familyDef(p.family).hex, borderColor: colors.line }]} />
                <Txt variant="caption" style={{ color: colors.text }}>
                  {t(`color.${p.family}`)} {p.count}
                </Txt>
              </View>
            ))}
          </View>
        </Section>

        {top.length > 0 ? (
          <Section title={t('profile.mostWorn')}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 12, paddingHorizontal: 20 }}>
              {top.map(({ garment, wears }) => (
                <GarmentTile key={garment.id} garment={garment} width={120} showStatus={false} subtitle={t('common.wears', { count: wears })} />
              ))}
            </ScrollView>
          </Section>
        ) : null}

        <Section title={t('profile.sizePassport')}>
          <Txt color="textMuted" style={{ marginTop: -6 }}>
            {t('profile.sizePassportBody')}
          </Txt>
          {profile.sizePassport.map((p, i) => (
            <View key={i} style={[styles.between, styles.passportRow, { borderColor: colors.line }]}>
              <Txt variant="label">
                {t(`slot.${p.slot}`)}
                {p.brand ? `, ${p.brand}` : ''}
              </Txt>
              <Txt variant="bodyStrong">{formatSize(p.size)}</Txt>
            </View>
          ))}
        </Section>

        <AccountSection />
        <ModerationEntry />
        <PrivacySection />
        <NotificationsSection />
        <WidgetSection />

        <Section title={t('profile.settings')}>
          <View style={{ gap: 8 }}>
            <Txt variant="label" color="textMuted">
              {t('profile.theme')}
            </Txt>
            <Segmented<ThemePreference>
              value={settings.theme}
              onChange={setTheme}
              options={[
                { value: 'dark', label: t('profile.themeDark') },
                { value: 'light', label: t('profile.themeLight') },
                { value: 'system', label: t('profile.themeSystem') },
              ]}
            />
          </View>
          <View style={{ gap: 8 }}>
            <Txt variant="label" color="textMuted">
              {t('profile.language')}
            </Txt>
            <View style={styles.languages} accessibilityRole="radiogroup" accessibilityLabel={t('profile.language')}>
              <Chip label={t('profile.languageSystem')} selected={settings.language === 'system'} onPress={() => setLanguage('system')} />
              {LOCALES.map((l) => (
                <Chip key={l} label={LOCALE_NAMES[l]} selected={settings.language === l} onPress={() => setLanguage(l)} />
              ))}
            </View>
          </View>
        </Section>

        {FEATURES.subscriptions ? (
          <Card tone="brass">
            <Txt variant="heading" style={{ color: colors.brass }}>
              {t('profile.proTitle')}
            </Txt>
            <Txt>{t('profile.proBody')}</Txt>
            <Button label={t('profile.proAction')} variant="brass" onPress={() => toast(t('scan.soon'))} />
          </Card>
        ) : null}

        {signedIn ? null : (
          <Button
            label={t('profile.resetDemo')}
          variant="ghost"
            onPress={() => confirmDestructive(t('profile.resetDemo'), t('profile.resetDemoBody'), t('common.apply'), t('common.cancel'), resetDemo)}
          />
        )}
        <View style={styles.legal}>
          <Txt variant="caption" accessibilityRole="link" style={styles.link} onPress={() => openLegal('privacy', locale)}>
            {t('legal.privacy')}
          </Txt>
          <Txt variant="caption" accessibilityRole="link" style={styles.link} onPress={() => openLegal('terms', locale)}>
            {t('legal.terms')}
          </Txt>
        </View>
        <Txt variant="caption" align="center">
          Closeteca. {t('profile.version', { value: appVersion() })}
        </Txt>
        <Txt variant="caption" align="center" accessibilityRole="link" style={styles.link} onPress={openWeatherCredit}>
          {t('profile.weatherCredit')}
        </Txt>
      </ScrollView>
    </View>
  );
}

/** "0.1.1 (2)": the version and, on a phone, the build number (scripts/version.mjs bumps both). */
function appVersion(): string {
  const config = Constants.expoConfig;
  const version = config?.version ?? '';
  const build = Platform.OS === 'android' ? config?.android?.versionCode : Platform.OS === 'ios' ? config?.ios?.buildNumber : undefined;
  return build ? `${version} (${build})` : version;
}

const styles = StyleSheet.create({
  legal: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 20 },
  languages: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  link: { textDecorationLine: 'underline' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  dna: { padding: 20, gap: 10 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  stat: { padding: 16, gap: 2 },
  paletteBar: { flexDirection: 'row', height: 28, overflow: 'hidden' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 12, height: 12, borderRadius: 6, borderWidth: StyleSheet.hairlineWidth * 2 },
  passportRow: { paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth },
});
