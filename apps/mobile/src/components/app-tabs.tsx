import { NativeTabs } from 'expo-router/native-tabs';

import { useI18n } from '@/lib/i18n';
import { useCloset } from '@/lib/store';
import { useTheme } from '@/lib/theme';

/**
 * Real native tab bar: Liquid Glass on iOS 26, Material 3 on Android.
 * The web preview uses app-tabs.web.tsx instead.
 */
export default function AppTabs() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const basket = useCloset((s) => s.garments.filter((g) => g.status === 'basket').length);

  return (
    <NativeTabs
      tintColor={colors.accent}
      backgroundColor={colors.surface}
      indicatorColor={colors.accentSoft}
      labelStyle={{ color: colors.textMuted, selected: { color: colors.text } }}
      minimizeBehavior="onScrollDown">
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>{t('tabs.today')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'sun.max', selected: 'sun.max.fill' }} md="sunny" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="closet">
        <NativeTabs.Trigger.Label>{t('tabs.closet')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="hanger" md="checkroom" />
        {basket > 0 ? <NativeTabs.Trigger.Badge>{String(basket)}</NativeTabs.Trigger.Badge> : null}
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="scan">
        <NativeTabs.Trigger.Label>{t('tabs.scan')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="camera.viewfinder" md="photo_camera" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="outfits">
        <NativeTabs.Trigger.Label>{t('tabs.outfits')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="sparkles" md="auto_awesome" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="social">
        <NativeTabs.Trigger.Label>{t('tabs.social')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'person.2', selected: 'person.2.fill' }} md="group" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
