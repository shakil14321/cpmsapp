import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { PasswordField } from '@/components/ui/password-field';
import { TextField } from '@/components/ui/text-field';

describe('TextField', () => {
  it('exposes the label and forwards typing', async () => {
    const onChangeText = jest.fn();
    await render(<TextField label="Full name" value="" onChangeText={onChangeText} />);

    expect(screen.getByText('Full name')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Full name'), 'Ada Lovelace');

    expect(onChangeText).toHaveBeenCalledWith('Ada Lovelace');
  });

  it('renders the validation error', async () => {
    await render(
      <TextField
        label="Full name"
        value=""
        onChangeText={() => undefined}
        error="Enter your full name."
      />,
    );

    expect(screen.getByText('Enter your full name.')).toBeTruthy();
    expect(screen.getByLabelText('Full name').props['aria-invalid']).toBe(true);
  });

  it('prefers the hint when there is no error', async () => {
    await render(
      <TextField
        label="Employee code"
        value=""
        onChangeText={() => undefined}
        hint="Shown on orders and reports."
      />,
    );

    expect(screen.getByText('Shown on orders and reports.')).toBeTruthy();
  });
});

describe('PasswordField', () => {
  it('toggles visibility through an accessible control', async () => {
    await render(
      <PasswordField label="Password" value="secret" onChangeText={() => undefined} />,
    );

    expect(screen.getByLabelText('Password').props.secureTextEntry).toBe(true);

    await fireEvent.press(screen.getByRole('button', { name: 'Show password' }));
    expect(screen.getByLabelText('Password').props.secureTextEntry).toBe(false);

    await fireEvent.press(screen.getByRole('button', { name: 'Hide password' }));
    expect(screen.getByLabelText('Password').props.secureTextEntry).toBe(true);
  });
});
