import { useState } from 'react';
import { Pressable, Text } from 'react-native';

import { TextField, type TextFieldProps } from '@/components/ui/text-field';
import { useTheme } from '@/hooks/use-theme';

export type PasswordFieldProps = Omit<
  TextFieldProps,
  'secureTextEntry' | 'trailing'
> & {
  label?: string;
};

/**
 * Password input with a show/hide toggle.
 *
 * Keeps `secureTextEntry` under the component's control so the toggle cannot
 * leave the field visible by accident; every other prop is forwarded to
 * `TextField`.
 */
export function PasswordField({ label = 'Password', ...rest }: PasswordFieldProps) {
  const theme = useTheme();
  const [visible, setVisible] = useState(false);

  return (
    <TextField
      autoCapitalize="none"
      autoCorrect={false}
      {...rest}
      label={label}
      secureTextEntry={!visible}
      trailing={
        <Pressable
          onPress={() => setVisible((current) => !current)}
          accessibilityRole="button"
          accessibilityLabel={visible ? 'Hide password' : 'Show password'}
          hitSlop={8}
        >
          <Text style={{ color: theme.colors.primary, fontSize: 13, fontWeight: 600 }}>
            {visible ? 'Hide' : 'Show'}
          </Text>
        </Pressable>
      }
    />
  );
}
