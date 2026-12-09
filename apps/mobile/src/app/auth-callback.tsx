import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';

import { Txt } from '@/components/ui/text';
import { exchangeAuthCode, useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';

/**
 * Where Google/Apple and the sign-in link of an email send people back. On web the Supabase client
 * trades the ?code= for a session by itself. On a phone the browser sheet usually hands an OAuth URL
 * to the app directly; when the system opens this route instead (always, for the email link, which
 * may arrive while the app is already open), finish the exchange here.
 */
export default function AuthCallbackScreen() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const status = useAuth((s) => s.status);
  const [failed, setFailed] = useState(false);
  const { code, error } = useLocalSearchParams<{ code?: string; error?: string }>();

  useEffect(() => {
    if (Platform.OS === 'web' || !code) return;
    exchangeAuthCode(code).catch(() => setFailed(true));
  }, [code]);

  if (status === 'signedIn' || failed || (!code && error)) return <Redirect href="/" />;
  if (status === 'signedOut' && Platform.OS === 'web' && !window.location.search.includes('code=')) return <Redirect href="/" />;

  return (
    <View style={[styles.center, { backgroundColor: colors.bg }]}>
      <ActivityIndicator color={colors.accent} />
      <Txt color="textMuted">{t('auth.signingIn')}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 },
});
