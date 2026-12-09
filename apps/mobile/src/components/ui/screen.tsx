import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Platform, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useI18n } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';

import { IconButton } from './button';
import { Txt } from './text';

/** Space reserved under content for the floating tab bar. */
export const TAB_BAR_SPACE = Platform.select({ ios: 96, android: 104, default: 112 });

interface ScreenProps {
  title?: string;
  subtitle?: string;
  right?: ReactNode;
  children: ReactNode;
  /** Tab screens leave room for the tab bar; modal screens don't. */
  inTabs?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
}

export function Screen({ title, subtitle, right, children, inTabs = true, contentStyle }: ScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.fill, { backgroundColor: colors.bg }]}>
      <ScrollView
        contentInsetAdjustmentBehavior="never"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 12, paddingBottom: insets.bottom + (inTabs ? TAB_BAR_SPACE : 32) },
          contentStyle,
        ]}>
        {title ? (
          <View style={styles.header}>
            <View style={styles.flex}>
              <Txt variant="title" accessibilityRole="header">
                {title}
              </Txt>
              {subtitle ? (
                <Txt variant="label" color="textMuted" style={{ marginTop: 4 }}>
                  {subtitle}
                </Txt>
              ) : null}
            </View>
            {right ? <View style={styles.right}>{right}</View> : null}
          </View>
        ) : null}
        {children}
      </ScrollView>
    </View>
  );
}

/** Header for screens presented over the tabs (detail pages, sheets). */
export function ModalHeader({ title, right, mode = 'close' }: { title?: string; right?: ReactNode; mode?: 'close' | 'back' }) {
  const { t } = useI18n();
  return (
    <View style={styles.modalHeader}>
      <IconButton icon={mode === 'close' ? 'close' : 'back'} label={t('common.close')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      {title ? (
        <Txt variant="subheading" numberOfLines={1} style={styles.modalTitle}>
          {title}
        </Txt>
      ) : (
        <View style={styles.flex} />
      )}
      <View style={styles.right}>{right}</View>
    </View>
  );
}

export function Section({ title, action, onAction, children, style }: { title: string; action?: string; onAction?: () => void; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return (
    <View style={[{ gap: 14 }, style]}>
      <View style={styles.sectionHeader}>
        <Txt variant="heading" accessibilityRole="header" style={styles.flex}>
          {title}
        </Txt>
        {action && onAction ? (
          <Txt variant="label" style={{ color: colors.accent }} onPress={onAction} accessibilityRole="link">
            {action}
          </Txt>
        ) : null}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, gap: 28 },
  header: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  right: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  modalHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  modalTitle: { flex: 1, textAlign: 'center' },
  sectionHeader: { flexDirection: 'row', alignItems: 'baseline', gap: 12 },
});
