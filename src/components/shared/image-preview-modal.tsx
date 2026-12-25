import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Spacing } from '@/constants/theme';

/**
 * Full-screen image viewer.
 *
 * Shows one image on a black backdrop with a close control. The image keeps
 * its aspect ratio and fits the whole screen.
 */
export function ImagePreviewModal({
  visible,
  uri,
  onClose,
  accessibilityLabel,
}: {
  visible: boolean;
  uri: string | null;
  onClose: () => void;
  accessibilityLabel?: string;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible && !!uri}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
      accessibilityViewIsModal
    >
      <View style={styles.root}>
        {uri ? (
          <Image
            source={{ uri }}
            style={styles.image}
            contentFit="contain"
            accessibilityLabel={accessibilityLabel}
            transition={150}
          />
        ) : null}
        <Pressable
          onPress={onClose}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={t('common:actions.close')}
          style={[
            styles.close,
            { top: insets.top + Spacing.three, right: Spacing.three },
          ]}
        >
          <Text style={styles.closeText}>
            {t('common:actions.close')}
          </Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    flex: 1,
    width: '100%',
  },
  close: {
    position: 'absolute',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.two,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  closeText: {
    color: '#FFF',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
  },
});
