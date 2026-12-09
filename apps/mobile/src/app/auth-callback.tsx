import * as Linking from 'expo-linking';
import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';

import { Txt } from '@/components/ui/text';
import { completeOAuth, useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';

/**
 * Where Google/Apple send people back. On web the Supabase client trades the ?code= for a session
 * by itself; on a phone the browser sheet usually hands the URL to the app directly, but if the
 * system opens this route instead, finish the exchange here.
 */
export default function AuthCallbackScreen() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const status = useAuth((s) => s.status);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    void Linking.getInitialURL().then((url) => {
      if (url?.includes('code=')) return completeOAuth(url).catch(() => setFailed(true));
    });
  }, []);

  if (status === 'signedIn' || failed) return <Redirect href="/" />;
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
