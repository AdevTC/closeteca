import { feltTemperature, type WeatherSnapshot } from '@closeteca/core';
import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/lib/i18n';
import { WEATHER_ICONS } from '@/lib/icons';
import { useTheme } from '@/lib/theme';

import { Icon } from './ui/icon';
import { Txt } from './ui/text';

export function weatherAdviceKey(w: WeatherSnapshot) {
  if (w.precipitation >= 50) return 'weather.adviceRain' as const;
  const temp = feltTemperature(w);
  if (temp >= 25) return 'weather.adviceHot' as const;
  if (temp >= 18) return 'weather.adviceMild' as const;
  if (temp >= 11) return 'weather.adviceCool' as const;
  return 'weather.adviceCold' as const;
}

/** Today's weather as a sentence, because that's how people decide what to wear. */
export function WeatherGlance({ weather }: { weather: WeatherSnapshot }) {
  const { colors } = useTheme();
  const { t } = useI18n();
  return (
    <View style={styles.row}>
      <Icon name={WEATHER_ICONS[weather.condition]} size={30} color={colors.brass} />
      <View style={{ flex: 1 }}>
        <Txt variant="heading">{t('weather.headline', { temp: weather.tempMax, condition: t(`weather.${weather.condition}`) })}</Txt>
        <Txt variant="label" color="textMuted">
          {t(weatherAdviceKey(weather))} {t('weather.range', { min: weather.tempMin, max: weather.tempMax })}
        </Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
});
