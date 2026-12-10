import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Field } from '@/components/ui/bits';
import { Button } from '@/components/ui/button';
import { ModalHeader } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { EMAIL_PATTERN, EMAIL_SIGN_IN, authErrorKind, sendEmailCode, verifyEmailCode, type AuthErrorKind } from '@/lib/auth';
import { haptic, toast } from '@/lib/feedback';
import { useI18n } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';

const CODE_LENGTH = 6;
const RESEND_AFTER = 30; // seconds, matches [auth.email] max_frequency
// Until the project has its own SMTP the email carries a link, opened on this device, not a code.
const LINK = EMAIL_SIGN_IN === 'link';

/** Email → 6-digit code (or a link) → in. No passwords. */
export default function SignInScreen() {
  const { t, locale } = useI18n();
  const { colors, radii, fonts } = useTheme();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AuthErrorKind | null>(null);
  const [wait, setWait] = useState(0);
  const codeInput = useRef<ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const send = async (address: string) => {
    const clean = address.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(clean)) return setError('invalidEmail');
    setBusy(true);
    setError(null);
    try {
      await sendEmailCode(clean, locale);
      if (sentTo === clean) toast(t(LINK ? 'auth.linkSent' : 'auth.codeSent'));
      setSentTo(clean);
      setCode('');
      setWait(RESEND_AFTER);
      if (!LINK) setTimeout(() => codeInput.current?.focus(), 250);
    } catch (e) {
      setError(authErrorKind(e));
    } finally {
      setBusy(false);
    }
  };

  const verify = async (value: string) => {
    if (!sentTo || value.length !== CODE_LENGTH) return;
    setBusy(true);
    setError(null);
    try {
      await verifyEmailCode(sentTo, value);
      haptic.success();
      // The session flips the navigation guards; this screen goes away on its own.
    } catch (e) {
      haptic.warning();
      setError(authErrorKind(e));
      setBusy(false);
    }
  };

  const onCode = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, CODE_LENGTH);
    setCode(digits);
    if (error) setError(null);
    if (digits.length === CODE_LENGTH) void verify(digits);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 32 }]}>
        <ModalHeader mode="back" />
        {sentTo === null ? (
          <View style={styles.block}>
            <Txt variant="title" accessibilityRole="header">
              {t('auth.emailTitle')}
            </Txt>
            <Txt color="textMuted">{t(LINK ? 'auth.emailBodyLink' : 'auth.emailBody')}</Txt>
            <Field
              icon="mail"
              value={email}
              onChangeText={(v) => {
                setEmail(v);
                if (error) setError(null);
              }}
              placeholder={t('auth.emailPlaceholder')}
              accessibilityLabel={t('auth.emailPlaceholder')}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="send"
              autoFocus
              onSubmitEditing={() => void send(email)}
            />
            {error ? <ErrorLine kind={error} /> : null}
            <Button label={t(LINK ? 'auth.sendLink' : 'auth.sendCode')} size="lg" loading={busy} disabled={email.trim().length < 5} onPress={() => void send(email)} />
          </View>
        ) : (
          <View style={styles.block}>
            <Txt variant="title" accessibilityRole="header">
              {t('auth.codeTitle')}
            </Txt>
            <Txt color="textMuted">{t(LINK ? 'auth.linkBody' : 'auth.codeBody', { email: sentTo })}</Txt>
            {LINK ? null : (
              <>
                <TextInput
                  ref={codeInput}
                  value={code}
                  onChangeText={onCode}
                  placeholder={t('auth.codePlaceholder')}
                  accessibilityLabel={t('auth.codePlaceholder')}
                  placeholderTextColor={colors.textFaint}
                  selectionColor={colors.accent}
                  keyboardType="number-pad"
                  autoComplete="one-time-code"
                  textContentType="oneTimeCode"
                  maxLength={CODE_LENGTH}
                  editable={!busy}
                  style={[
                    styles.code,
                    {
                      backgroundColor: colors.surfaceHigh,
                      borderRadius: radii.field,
                      color: colors.text,
                      fontFamily: code ? fonts.display : fonts.body,
                      fontSize: code ? 34 : 17,
                      letterSpacing: code ? 12 : 0,
                      borderColor: error ? colors.danger : 'transparent',
                    },
                  ]}
                />
                {error ? <ErrorLine kind={error} /> : null}
                <Button label={t('auth.verify')} size="lg" loading={busy} disabled={code.length !== CODE_LENGTH} onPress={() => void verify(code)} />
              </>
            )}
            {LINK && error ? <ErrorLine kind={error} /> : null}
            <View style={styles.links}>
              <Txt
                variant="label"
                accessibilityRole="link"
                accessibilityState={{ disabled: wait > 0 || busy }}
                style={{ color: wait > 0 ? colors.textFaint : colors.accent }}
                onPress={wait > 0 || busy ? undefined : () => void send(sentTo)}>
                {wait > 0 ? t('auth.resendIn', { count: wait }) : t(LINK ? 'auth.resendLink' : 'auth.resend')}
              </Txt>
              <Txt
                variant="label"
                color="textMuted"
                accessibilityRole="link"
                onPress={() => {
                  setSentTo(null);
                  setCode('');
                  setError(null);
                }}>
                {t('auth.changeEmail')}
              </Txt>
            </View>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function ErrorLine({ kind }: { kind: AuthErrorKind }) {
  const { t } = useI18n();
  return (
    <Txt variant="label" color="danger" accessibilityLiveRegion="polite" accessibilityRole="alert">
      {t(`auth.${kind}`)}
    </Txt>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, gap: 20, maxWidth: 560, width: '100%', alignSelf: 'center' },
  block: { gap: 16 },
  code: { height: 64, paddingHorizontal: 18, borderWidth: 1.5, textAlign: 'center' },
  links: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 4 },
});
