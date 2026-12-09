import { TabList, TabSlot, TabTrigger, Tabs, type TabTriggerSlotProps } from 'expo-router/ui';
import { Pressable, StyleSheet, View } from 'react-native';

import { useI18n } from '@/lib/i18n';
import type { IconName } from '@/lib/icons';
import { useTheme } from '@/lib/theme';

import { Icon } from './ui/icon';
import { Txt } from './ui/text';

/**
 * Web preview of the app (the public website is apps/web). A floating glass tab bar that mirrors
 * the native one, so screens can be reviewed in a browser at phone size.
 */
export default function AppTabs() {
  const { t } = useI18n();
  const tabs: Array<{ name: string; href: '/' | '/closet' | '/scan' | '/outfits' | '/social'; icon: IconName; label: string }> = [
    { name: 'index', href: '/', icon: 'today', label: t('tabs.today') },
    { name: 'closet', href: '/closet', icon: 'closet', label: t('tabs.closet') },
    { name: 'scan', href: '/scan', icon: 'scan', label: t('tabs.scan') },
    { name: 'outfits', href: '/outfits', icon: 'outfits', label: t('tabs.outfits') },
    { name: 'social', href: '/social', icon: 'social', label: t('tabs.social') },
  ];
  return (
    <Tabs>
      <TabSlot style={{ flex: 1 }} />
      <TabList asChild>
        <TabBar>
          {tabs.map((tab) => (
            <TabTrigger key={tab.name} name={tab.name} href={tab.href} asChild>
              <TabButton icon={tab.icon} label={tab.label} />
            </TabTrigger>
          ))}
        </TabBar>
      </TabList>
    </Tabs>
  );
}

function TabBar({ children, ...rest }: { children?: React.ReactNode }) {
  const { colors, name } = useTheme();
  return (
    <View {...rest} style={styles.wrap} pointerEvents="box-none">
      <View style={[styles.bar, { borderColor: colors.line, backgroundColor: colors.surface, boxShadow: name === 'dark' ? '0 8px 24px rgba(0,0,0,0.45)' : '0 8px 24px rgba(20,25,56,0.14)' }]}>
        {children}
      </View>
    </View>
  );
}

function TabButton({ icon, label, isFocused, ...props }: Omit<TabTriggerSlotProps, 'ref'> & { icon: IconName; label: string }) {
  const { colors } = useTheme();
  const tint = isFocused ? colors.accent : colors.textMuted;
  return (
    <Pressable {...props} accessibilityRole="tab" accessibilityState={{ selected: !!isFocused }} accessibilityLabel={label} style={styles.button}>
      <Icon name={icon} size={22} color={tint} />
      <Txt variant="caption" style={{ color: isFocused ? colors.text : colors.textMuted, fontSize: 11 }}>
        {label}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 16, alignItems: 'center' },
  bar: {
    flexDirection: 'row',
    borderRadius: 32,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderWidth: 1,
    overflow: 'hidden',
    width: '92%',
    maxWidth: 440,
    justifyContent: 'space-between',
  },
  button: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 6 },
});
