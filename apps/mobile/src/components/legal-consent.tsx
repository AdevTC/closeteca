import { Fragment } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Txt } from '@/components/ui/text';
import { useI18n } from '@/lib/i18n';
import { openLegal } from '@/lib/legal';
import { useTheme } from '@/lib/theme';

/**
 * "I accept the terms of use and the privacy policy": a checkbox whose label links to both, and the
 * zero-tolerance line the App Store asks for before anyone can post (guideline 1.2).
 */
export function LegalConsent({ accepted, onChange }: { accepted: boolean; onChange: (accepted: boolean) => void }) {
  const { t, locale } = useI18n();
  const { colors } = useTheme();
  // "Acepto las <terms>condiciones</terms> y la <privacy>política</privacy>…" → text, tag, inner, text…
  const parts = t('legal.accept').split(/<(terms|privacy)>(.*?)<\/\1>/);
  const plain = parts.filter((_, i) => i % 3 !== 1).join('');

  return (
    <View style={{ gap: 14 }}>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: accepted }}
          accessibilityLabel={plain}
          hitSlop={10}
          onPress={() => onChange(!accepted)}
          style={[styles.check, { backgroundColor: accepted ? colors.accent : 'transparent', borderColor: accepted ? colors.accent : colors.textFaint }]}>
          {accepted ? <Icon name="check" size={16} color={colors.accentText} /> : null}
        </Pressable>
        <Txt style={{ flex: 1 }} onPress={() => onChange(!accepted)}>
          {parts.map((part, i) => {
            if (i % 3 === 1) return null;
            const tag = parts[i - 1];
            if (i % 3 === 2) {
              return (
                <Txt key={i} accessibilityRole="link" color="accent" style={styles.link} onPress={() => openLegal(tag === 'terms' ? 'terms' : 'privacy', locale)}>
                  {part}
                </Txt>
              );
            }
            return <Fragment key={i}>{part}</Fragment>;
          })}
        </Txt>
      </View>
      <Txt variant="caption">{t('legal.zeroTolerance')}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  check: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  link: { textDecorationLine: 'underline' },
});
