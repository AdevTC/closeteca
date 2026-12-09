import { CameraView, useCameraPermissions, type CameraType } from 'expo-camera';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, IconButton } from '@/components/ui/button';
import { Txt } from '@/components/ui/text';
import { haptic } from '@/lib/feedback';
import { useI18n } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { goBack } from '@/lib/nav';

export default function CameraScreen() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const camera = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>('back');
  const [busy, setBusy] = useState(false);

  if (!permission) return <View style={{ flex: 1, backgroundColor: '#000' }} />;

  if (!permission.granted) {
    return (
      <View style={[styles.permission, { backgroundColor: colors.bg, paddingTop: insets.top + 12 }]}>
        <View style={{ alignSelf: 'flex-start' }}>
          <IconButton icon="close" label={t('common.close')} onPress={() => goBack()} />
        </View>
        <View style={styles.permissionBody}>
          <Txt variant="title" align="center">
            {t('scan.permissionTitle')}
          </Txt>
          <Txt color="textMuted" align="center">
            {t('scan.permissionBody')}
          </Txt>
          <Button label={t('scan.permissionAction')} icon="camera" size="lg" onPress={() => void requestPermission()} />
        </View>
      </View>
    );
  }

  const capture = async () => {
    if (!camera.current || busy) return;
    setBusy(true);
    haptic.impact();
    try {
      const photo = await camera.current.takePictureAsync({ quality: 0.85, exif: false });
      if (photo?.uri) router.replace({ pathname: '/scan-review', params: { uri: photo.uri } });
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.fill}>
      <CameraView ref={camera} style={StyleSheet.absoluteFill} facing={facing} />
      <View style={[styles.top, { paddingTop: insets.top + 12 }]}>
        <IconButton icon="close" label={t('common.close')} onPress={() => goBack()} />
        <Txt variant="label" style={styles.hint}>
          {t('scan.tipSpread')}
        </Txt>
      </View>
      <View pointerEvents="none" style={[styles.frame, { borderColor: 'rgba(255,255,255,0.55)' }]} />
      <View style={[styles.bottom, { paddingBottom: insets.bottom + 28 }]}>
        <View style={{ width: 42 }} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('scan.capture')}
          onPress={() => void capture()}
          style={({ pressed }) => [styles.shutter, { borderColor: '#FFF', opacity: busy ? 0.5 : 1, transform: [{ scale: pressed ? 0.94 : 1 }] }]}>
          <View style={[styles.shutterInner, { backgroundColor: colors.accent }]} />
        </Pressable>
        <IconButton icon="flip" label={t('scan.flip')} onPress={() => setFacing((f) => (f === 'back' ? 'front' : 'back'))} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#000' },
  top: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', gap: 12 },
  hint: { flex: 1, color: '#FFF', textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 6 },
  frame: { position: 'absolute', top: '16%', bottom: '22%', left: '6%', right: '6%', borderWidth: 2, borderRadius: 28, borderStyle: 'dashed' },
  bottom: { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 36 },
  shutter: { width: 78, height: 78, borderRadius: 39, borderWidth: 4, alignItems: 'center', justifyContent: 'center' },
  shutterInner: { width: 62, height: 62, borderRadius: 31 },
  permission: { flex: 1, paddingHorizontal: 24 },
  permissionBody: { flex: 1, justifyContent: 'center', gap: 16 },
});
