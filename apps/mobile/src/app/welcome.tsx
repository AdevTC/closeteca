import { demoCloset } from '@closeteca/core';
import * as AppleAuthentication from 'expo-apple-authentication';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { GarmentArt } from '@/components/garment-art';
import { Button } from '@/components/ui/button';
import { Txt } from '@/components/ui/text';
import { authErrorKind, nativeAppleAvailable, signInWithApple, signInWithProvider } from '@/lib/auth';
import { toast } from '@/lib/feedback';
import { localToday } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { useCloset } from '@/lib/store';
import { SOCIAL_PROVIDERS, type SocialProvider } from '@/lib/supabase';
import { useTheme } from '@/lib/theme';
import { goBack } from '@/lib/nav';

/** A jacket, a shirt, a polo, a jumper and a tee from the sample closet, on hangers. */
const RAIL = [27, 23, 19, 25, 1];

function Hanger({ color, width }: { color: string; width: number }) {
  return (
    <Svg width={width} height={width * 0.55} viewBox="0 0 64 35">
      <Path d="M32 15 C32 10 38 10 38 5.5 C38 2.5 35.5 1 32.5 1 C29.5 1 27.5 3 27.5 5.5" stroke={color} strokeWidth={2.2} fill="none" strokeLinecap="round" />
      <Path d="M32 15 L4 31 Q2 33 5 33 L59 33 Q62 33 60 31 Z" stroke={color} strokeWidth={2.2} fill="none" strokeLinejoin="round" />
    </Svg>
  );
}

export default function WelcomeScreen() {
  const { t } = useI18n();
  const { colors, radii, name } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const guest = useCloset((s) => s.guest);
  const [busy, setBusy] = useState<SocialProvider | null>(null);
  const [appleNative, setAppleNative] = useState(false);

  const rail = useMemo(() => {
    const closet = demoCloset(localToday());
    return RAIL.map((i) => closet[i]!).filter(Boolean);
  }, []);
  const content = Math.min(width, 520) - 40;
  const piece = Math.min(104, (content + 4 * 18) / rail.length);

  useEffect(() => {
    if (SOCIAL_PROVIDERS.includes('apple')) void nativeAppleAvailable().then(setAppleNative);
  }, []);

  const social = async (provider: SocialProvider) => {
    setBusy(provider);
    try {
      if (provider === 'apple' && appleNative) await signInWithApple();
      else await signInWithProvider(provider);
    } catch (e) {
      toast(t(`auth.${authErrorKind(e)}`));
    } finally {
      setBusy(null);
    }
  };

  // The guard opens the app as soon as guest is set; then leave this screen.
  const explore = () => {
    if (!guest) useCloset.getState().startGuest();
    goBack();
  };

  return (
    <View style={[styles.fill, { backgroundColor: colors.bg, paddingTop: insets.top + 16, paddingBottom: insets.bottom + 20 }]}>
      <View style={[styles.column, { width: content }]}>
        <Txt variant="heading" style={{ color: colors.text }}>
          closeteca
        </Txt>

        {/* The rail: the one moment of motion, garments sliding onto their hangers. */}
        <View style={styles.railWrap} accessible={false} importantForAccessibility="no-hide-descendants">
          <Animated.View entering={FadeIn.duration(500)} style={[styles.rod, { backgroundColor: colors.brass }]} />
          <View style={styles.rail}>
            {rail.map((g, i) => (
              <Animated.View
                key={g.id}
                entering={FadeInDown.delay(180 + i * 110)
                  .springify()
                  .damping(14)}
                style={{ width: piece, marginLeft: i === 0 ? 0 : -18, zIndex: rail.length - i, alignItems: 'center' }}>
                <Hanger color={colors.brass} width={piece * 0.62} />
                <GarmentArt garment={g} size={piece} style={{ marginTop: -piece * 0.12 }} />
              </Animated.View>
            ))}
          </View>
        </View>

        <View style={styles.copy}>
          <Txt variant="display" accessibilityRole="header">
            {t('auth.welcomeTitle')}
          </Txt>
          <Txt color="textMuted">{t('auth.welcomeBody')}</Txt>
        </View>

        <View style={styles.actions}>
          {SOCIAL_PROVIDERS.includes('apple') && appleNative ? (
            <AppleAuthentication.AppleAuthenticationButton
              buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
              buttonStyle={name === 'dark' ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
              cornerRadius={radii.field}
              style={{ width: content, height: 52 }}
              onPress={() => void social('apple')}
            />
          ) : SOCIAL_PROVIDERS.includes('apple') ? (
            <Button label={t('auth.continueApple')} variant="secondary" size="lg" loading={busy === 'apple'} onPress={() => void social('apple')} />
          ) : null}
          {SOCIAL_PROVIDERS.includes('google') ? (
            <Button label={t('auth.continueGoogle')} variant="secondary" size="lg" loading={busy === 'google'} onPress={() => void social('google')} />
          ) : null}
          <Button label={t('auth.continueEmail')} icon="mail" size="lg" onPress={() => router.push('/sign-in')} />
          <Txt variant="label" align="center" color="textMuted" accessibilityRole="link" onPress={explore} style={styles.explore}>
            {t('auth.exploreDemo')}
          </Txt>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, alignItems: 'center' },
  column: { flex: 1, gap: 28 },
  railWrap: { flex: 1, justifyContent: 'center', paddingBottom: 24 },
  rod: { height: 3, borderRadius: 2, marginHorizontal: -8, marginBottom: -2 },
  rail: { flexDirection: 'row', justifyContent: 'center' },
  copy: { gap: 12 },
  actions: { gap: 12 },
  explore: { paddingVertical: 10 },
});
