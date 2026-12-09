import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { Button } from '@/components/ui/button';

describe('Button', () => {
  it('renders the label as an accessible button', async () => {
    await render(<Button label="Save changes" onPress={() => undefined} />);

    expect(screen.getByRole('button', { name: 'Save changes' })).toBeTruthy();
    expect(screen.getByText('Save changes')).toBeTruthy();
  });

  it('calls onPress once', async () => {
    const onPress = jest.fn();
    await render(<Button label="Save" onPress={onPress} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('blocks presses and reports busy while loading', async () => {
    const onPress = jest.fn();
    await render(<Button label="Saving" loading onPress={onPress} />);

    const button = screen.getByRole('button', { name: 'Saving' });
    expect(button.props.accessibilityState).toEqual({
      disabled: true,
      busy: true,
    });

    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('blocks presses when disabled', async () => {
    const onPress = jest.fn();
    await render(<Button label="Delete" variant="danger" disabled onPress={onPress} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));

    expect(onPress).not.toHaveBeenCalled();
  });

  it('renders children instead of the label', async () => {
    await render(
      <Button accessibilityLabel="Custom action">
        <Text>Custom content</Text>
      </Button>,
    );

    expect(screen.getByText('Custom content')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Custom action' })).toBeTruthy();
  });
});
