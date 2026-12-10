import { productUrl } from '@closeteca/core';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Card, Field } from '@/components/ui/bits';
import { Button } from '@/components/ui/button';
import { ModalHeader } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { useI18n } from '@/lib/i18n';
import { clearSharedText, sharedText, useSharedTextWhileOpen } from '@/lib/incoming-share';
import { useCloset } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/lib/theme';

/**
 * Paste a shop link, or everything a shop's app shares with it (its words help when the page
 * can't be read). The review screen does the importing, like a scanned photo.
 */
export default function ImportLinkSheet() {
  const params = useLocalSearchParams<{ url?: string }>();
  const { t } = useI18n();
  const { colors } = useTheme();
  const signedIn = useCloset((s) => s.account !== null);
  // Opened by "Share → Closeteca": take what the shop's app shared, once.
  const [text, setText] = useState(() => params.url ?? sharedText());
  useEffect(() => {
    if (!params.url) clearSharedText();
  }, [params.url]);
  useSharedTextWhileOpen(setText);
  const valid = productUrl(text) !== null;
  const wrong = text.trim().length > 8 && !valid;

  const importIt = () => {
    if (valid) router.replace({ pathname: '/scan-review', params: { link: text.trim() } });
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
          icon="link"
          accessibilityLabel={t('importLink.label')}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          returnKeyType="go"
          autoFocus
          onSubmitEditing={importIt}
        />
        {wrong ? (
          <Txt variant="caption" color="accent" accessibilityLiveRegion="polite">
            {t('importLink.invalid')}
          </Txt>
        ) : null}
      </View>
      {!supabase || !signedIn ? (
        <Card tone="brass">
          <Txt variant="label">{t('importLink.demoNotice')}</Txt>
        </Card>
      ) : null}
      <Button label={t('importLink.action')} icon="link" size="lg" disabled={!valid} onPress={importIt} />
    </ScrollView>
  );
}
