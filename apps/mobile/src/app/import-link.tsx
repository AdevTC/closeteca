import { importKind } from '@closeteca/core';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Card, Field } from '@/components/ui/bits';
import { Button } from '@/components/ui/button';
import { ModalHeader } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { holdOrder } from '@/lib/held-order';
import { useI18n } from '@/lib/i18n';
import { clearSharedText, sharedText, useSharedTextWhileOpen } from '@/lib/incoming-share';
import { useCloset } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/lib/theme';

/**
 * Paste a shop link, everything a shop's app shares with it (its words help when the page can't
 * be read), or the text of an order confirmation email (every garment in it, with its size and
 * price). The review screen does the importing, like a scanned photo.
 */
export default function ImportLinkSheet() {
  const params = useLocalSearchParams<{ url?: string }>();
  const { t } = useI18n();
  const { colors } = useTheme();
  const signedIn = useCloset((s) => s.account !== null);
  // Opened by "Share → Closeteca": take what the other app shared, once.
  const [text, setText] = useState(() => params.url ?? sharedText());
  useEffect(() => {
    if (!params.url) clearSharedText();
  }, [params.url]);
  useSharedTextWhileOpen(setText);
  const kind = importKind(text);
  const wrong = text.trim().length > 8 && kind === null;
  const order = kind === 'order';
  const live = !!supabase && signedIn;

  const importIt = () => {
    if (kind === 'link') router.replace({ pathname: '/scan-review', params: { link: text.trim() } });
    if (kind === 'order') {
      holdOrder(text);
      router.replace({ pathname: '/scan-review', params: { order: '1' } });
    }
  };

  return (
    <ScrollView style={{ backgroundColor: colors.surface }} contentContainerStyle={{ padding: 20, gap: 16 }} keyboardShouldPersistTaps="handled">
      <ModalHeader title={t('importLink.title')} />
      <Txt color="textMuted">{t('importLink.body')}</Txt>
      <View style={{ gap: 8 }}>
        <Field
          value={text}
          onChangeText={setText}
          placeholder={t('importLink.placeholder')}
          icon={order ? 'mail' : 'link'}
          accessibilityLabel={t('importLink.label')}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType={order ? 'default' : 'url'}
          // Always several lines: a single-line field turns a pasted email's line breaks into spaces,
          // and the order is read line by line. In a link, the keyboard's Go still sends it.
          multiline
          style={{ minHeight: order ? 132 : undefined, maxHeight: 220, textAlignVertical: 'top' }}
          returnKeyType="go"
          submitBehavior={order ? 'newline' : 'submit'}
          autoFocus
          onSubmitEditing={importIt}
        />
        {wrong ? (
          <Txt variant="caption" color="accent" accessibilityLiveRegion="polite">
            {t('importLink.invalid')}
          </Txt>
        ) : null}
        {order ? (
          <Txt variant="caption" color="textMuted" accessibilityLiveRegion="polite">
            {live ? `${t('importOrder.detected')} ${t('importOrder.privacy')}` : t('importOrder.detected')}
          </Txt>
        ) : null}
      </View>
      {!live ? (
        <Card tone="brass">
          <Txt variant="label">{t(order ? 'importOrder.demoNotice' : 'importLink.demoNotice')}</Txt>
        </Card>
      ) : null}
      <Button label={t(order ? 'importOrder.action' : 'importLink.action')} icon={order ? 'mail' : 'link'} size="lg" disabled={kind === null} onPress={importIt} />
    </ScrollView>
  );
}
