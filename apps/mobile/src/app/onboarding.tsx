import { HANDLE_MAX, isPlaceholderHandle, isValidHandle, normalizeHandle, suggestHandle, TERMS_VERSION } from '@closeteca/core';
import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LegalConsent } from '@/components/legal-consent';
import { Avatar, Field } from '@/components/ui/bits';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Txt } from '@/components/ui/text';
import { signOut, useAuth } from '@/lib/auth';
import { haptic, toast } from '@/lib/feedback';
import { useI18n } from '@/lib/i18n';
import { useCloset } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { syncNow, useSyncStatus } from '@/lib/sync';
import { useTheme } from '@/lib/theme';

type HandleState = 'idle' | 'checking' | 'free' | 'taken' | 'invalid';

/**
 * First sign-in: pick the name and @username friends will see, and accept the terms. Someone who
 * already has a username lands here only when the terms change, to accept the new ones.
 */
export default function OnboardingScreen() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const loaded = useCloset((s) => s.profile.handle !== '');
  const named = useCloset((s) => !isPlaceholderHandle(s.profile.handle));
  const sync = useSyncStatus((s) => s.status);

  // The profile arrives with the first pull; until then there's nothing to prefill from.
  if (!loaded) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        {sync === 'offline' || sync === 'error' ? (
          <>
            <Icon name="cloudOff" size={28} color={colors.textMuted} />
            <Txt color="textMuted" align="center">
              {t('account.offline')}
            </Txt>
            <Button label={t('common.retry')} variant="secondary" size="sm" onPress={() => void syncNow()} />
          </>
        ) : (
          <ActivityIndicator color={colors.accent} />
        )}
      </View>
    );
  }
  return named ? <TermsUpdate /> : <OnboardingForm />;
}

/** Records the current terms on the account; the server stamps the time. */
async function acceptTerms(): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase.rpc('accept_terms', { accepted_version: TERMS_VERSION });
  if (error) return false;
  useCloset.setState((s) => ({ profile: { ...s.profile, termsVersion: TERMS_VERSION } }));
  return true;
}

function TermsUpdate() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);

  const accept = async () => {
    setBusy(true);
    const ok = await acceptTerms();
    if (ok) {
      haptic.success();
      return;
    }
    setBusy(false);
    haptic.warning();
    toast(t('legal.saveError'));
  };

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={[styles.content, { paddingTop: insets.top + 32, paddingBottom: insets.bottom + 32 }]}>
      <View style={{ gap: 10 }}>
        <Txt variant="title" accessibilityRole="header">
          {t('legal.updatedTitle')}
        </Txt>
        <Txt color="textMuted">{t('legal.updatedBody')}</Txt>
      </View>
      <LegalConsent accepted={accepted} onChange={setAccepted} />
      <View style={{ gap: 10 }}>
        <Button label={t('legal.acceptAndContinue')} size="lg" loading={busy} disabled={!accepted} onPress={() => void accept()} />
        <Button label={t('account.signOut')} variant="ghost" onPress={() => void signOut()} />
      </View>
    </ScrollView>
  );
}

function OnboardingForm() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const profile = useCloset((s) => s.profile);
  const account = useCloset((s) => s.account);
  const authName = useAuth((s) => s.name);

  // Prefilled with the name Apple/Google gave us, and a handle made from it or from the email.
  const [name, setName] = useState(() => profile.name || authName || '');
  const [handle, setHandle] = useState(() => suggestHandle(profile.name || authName || '', account?.email));
  const [edited, setEdited] = useState(false);
  const [checked, setChecked] = useState<{ handle: string; free: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [accepted, setAccepted] = useState(false);

  const state: HandleState = !handle
    ? 'idle'
    : !isValidHandle(handle)
      ? 'invalid'
      : checked?.handle === handle
        ? checked.free
          ? 'free'
          : 'taken'
        : 'checking';

  // Live availability, debounced; only the async answer touches state.
  useEffect(() => {
    if (!supabase || !isValidHandle(handle)) return;
    const client = supabase;
    let stale = false;
    const timer = setTimeout(async () => {
      const { data, error } = await client.rpc('handle_available', { candidate: handle });
      if (!stale && !error) setChecked({ handle, free: data === true });
    }, 350);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [handle]);

  const finish = async () => {
    if (!supabase || !account || state !== 'free' || !accepted) return;
    setBusy(true);
    const trimmed = name.trim();
    const { error } = await supabase.from('profiles').update({ name: trimmed, handle }).eq('id', account.userId);
    if (error) {
      setBusy(false);
      haptic.warning();
      if (error.code === '23505') setChecked({ handle, free: false });
      return;
    }
    if (!(await acceptTerms())) {
      setBusy(false);
      haptic.warning();
      toast(t('legal.saveError'));
      return;
    }
    haptic.success();
    // A real handle (and the accepted terms) lift the onboarding guard.
    useCloset.setState((s) => ({ profile: { ...s.profile, name: trimmed, handle } }));
  };

  const hint =
    state === 'invalid' ? t('auth.handleInvalid') : state === 'taken' ? t('auth.handleTaken') : state === 'free' ? t('auth.handleFree') : t('auth.handleHint');
  const hintColor = state === 'invalid' || state === 'taken' ? 'danger' : state === 'free' ? 'success' : 'textMuted';

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingTop: insets.top + 32, paddingBottom: insets.bottom + 32 }]}>
        <Avatar name={name || handle || '?'} hue={profile.avatarHue} size={72} />
        <View style={{ gap: 10 }}>
          <Txt variant="title" accessibilityRole="header">
            {t('auth.onboardingTitle')}
          </Txt>
          <Txt color="textMuted">{t('auth.onboardingBody')}</Txt>
        </View>

        <View style={{ gap: 8 }}>
          <Txt variant="label" color="textMuted">
            {t('auth.nameLabel')}
          </Txt>
          <Field
            value={name}
            onChangeText={(v) => {
              setName(v);
              if (!edited) setHandle(suggestHandle(v, account?.email));
            }}
            placeholder={t('auth.namePlaceholder')}
            accessibilityLabel={t('auth.nameLabel')}
            autoComplete="name"
            textContentType="name"
            maxLength={60}
          />
        </View>

        <View style={{ gap: 8 }}>
          <Txt variant="label" color="textMuted">
            {t('auth.handleLabel')}
          </Txt>
          <View style={styles.handleRow}>
            <Txt variant="subheading" color="textMuted" style={styles.at}>
              @
            </Txt>
            <View style={{ flex: 1 }}>
              <Field
                value={handle}
                onChangeText={(v) => {
                  setEdited(true);
                  setHandle(normalizeHandle(v.replace(/\s/g, '_')).slice(0, HANDLE_MAX));
                }}
                accessibilityLabel={t('auth.handleLabel')}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="username"
                textContentType="username"
                maxLength={HANDLE_MAX}
              />
            </View>
            {state === 'checking' ? <ActivityIndicator color={colors.textMuted} /> : null}
          </View>
          <Txt variant="caption" color={hintColor} accessibilityLiveRegion="polite">
            {hint}
          </Txt>
        </View>

        <LegalConsent accepted={accepted} onChange={setAccepted} />

        <Button
          label={t('auth.finish')}
          size="lg"
          loading={busy}
          disabled={state !== 'free' || name.trim().length === 0 || isPlaceholderHandle(handle) || !accepted}
          onPress={() => void finish()}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 32 },
  content: { paddingHorizontal: 20, gap: 24, maxWidth: 560, width: '100%', alignSelf: 'center' },
  handleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  at: { width: 16 },
});
