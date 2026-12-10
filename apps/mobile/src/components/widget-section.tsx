import { Platform, View } from 'react-native';
import { requestPinWidget } from 'react-native-android-widget';

import { toast } from '@/lib/feedback';
import { useI18n } from '@/lib/i18n';
import { OUTFIT_WIDGET } from '@/widget/outfit-data';

import { Button } from './ui/button';
import { Section } from './ui/screen';
import { Txt } from './ui/text';

/** Android: put today's outfit on the home screen. The launcher asks for confirmation itself. */
export function WidgetSection() {
  const { t } = useI18n();
  if (Platform.OS !== 'android') return null;

  const add = async () => {
    const asked = await requestPinWidget({ widgetName: OUTFIT_WIDGET }).catch(() => false);
    // Some launchers can't add widgets from an app: say where to find it instead.
    if (!asked) toast(t('widget.addByHand'));
  };

  return (
    <Section title={t('widget.title')}>
      <View style={{ gap: 10 }}>
        <Txt variant="caption">{t('widget.body')}</Txt>
        <Button label={t('widget.add')} icon="plus" variant="secondary" size="sm" onPress={() => void add()} style={{ alignSelf: 'flex-start' }} />
      </View>
    </Section>
  );
}
