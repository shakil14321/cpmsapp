import { Check } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/hooks/use-theme';
import { changeLanguage, isSupportedLanguage, SUPPORTED_LANGUAGES, type LanguageCode } from '@/i18n';
import { Space } from '@/theme';

/**
 * English / বাংলা selector.
 *
 * Switching is immediate — no restart, no confirmation dialog, no navigation
 * reset — and the choice is persisted in AsyncStorage (survives sign-out and
 * app restarts).
 */
export function LanguageSwitcher() {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const current: LanguageCode = isSupportedLanguage(i18n.language) ? i18n.language : 'en';

  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {SUPPORTED_LANGUAGES.map((language) => {
        const selected = current === language.code;
        const label =
          language.code === 'en'
            ? t('common:language.english')
            : t('common:language.bengali');
        return (
          <Pressable
            key={language.code}
            accessibilityRole="radio"
            accessibilityState={{ selected, checked: selected }}
            accessibilityLabel={
              language.code === 'en'
                ? t('common:language.changeToEnglish')
                : t('common:language.changeToBengali')
            }
            onPress={() => void changeLanguage(language.code)}
            style={[
              styles.option,
              {
                borderColor: selected ? theme.colors.primary : theme.colors.border,
                backgroundColor: selected
                  ? theme.colors.surfaceSelected
                  : theme.colors.surface,
              },
            ]}
          >
            <View style={styles.copy}>
              <Text style={[styles.nativeLabel, { color: theme.colors.text }]}>
                {label}
              </Text>
              <Text style={[styles.subLabel, { color: theme.colors.textSecondary }]}>
                {language.englishLabel}
              </Text>
            </View>
            {selected ? (
              <Check size={18} color={theme.colors.primary} strokeWidth={2.4} />
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: Space[2],
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space[3],
    minHeight: 52,
    paddingHorizontal: Space[3],
    paddingVertical: Space[2],
    borderRadius: 12,
    borderWidth: 1,
  },
  copy: {
    flex: 1,
    gap: 2,
  },
  nativeLabel: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
  },
  subLabel: {
    fontSize: 12,
    lineHeight: 16,
  },
});
