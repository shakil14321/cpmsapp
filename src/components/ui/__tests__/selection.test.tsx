import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { Checkbox } from '@/components/ui/checkbox';
import { Chip } from '@/components/ui/chip';
import { ProgressBar } from '@/components/ui/progress-bar';

describe('Chip', () => {
  it('reports its selected state', async () => {
    await render(<Chip label="Pending" selected onPress={() => undefined} />);

    expect(
      screen.getByRole('button', { name: 'Pending' }).props.accessibilityState,
    ).toEqual({ selected: true, disabled: false });
  });

  it('invokes onPress when selected', async () => {
    const onPress = jest.fn();
    await render(<Chip label="Completed" onPress={onPress} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Completed' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('renders read-only chips without a button role', async () => {
    await render(<Chip label="Owner" />);

    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText('Owner')).toBeTruthy();
  });
});

describe('Checkbox', () => {
  it('toggles and exposes the checked state', async () => {
    const onCheckedChange = jest.fn();
    await render(
      <Checkbox checked={false} onCheckedChange={onCheckedChange} label="Remember me" />,
    );

    const checkbox = screen.getByRole('checkbox', { name: 'Remember me' });
    expect(checkbox.props.accessibilityState.checked).toBe(false);

    await fireEvent.press(checkbox);

    expect(onCheckedChange).toHaveBeenCalledWith(true);
  });

  it('does not toggle when disabled', async () => {
    const onCheckedChange = jest.fn();
    await render(
      <Checkbox
        checked
        onCheckedChange={onCheckedChange}
        label="Required"
        disabled
      />,
    );

    await fireEvent.press(screen.getByRole('checkbox', { name: 'Required' }));

    expect(onCheckedChange).not.toHaveBeenCalled();
  });
});

describe('ProgressBar', () => {
  it('exposes the clamped value to assistive technology', async () => {
    await render(<ProgressBar value={40} label="Cutting" />);

    expect(screen.getByRole('progressbar').props.accessibilityValue).toEqual({
      min: 0,
      max: 100,
      now: 40,
    });
  });

  it('clamps values outside the range', async () => {
    await render(<ProgressBar value={150} label="Over" />);
    expect(screen.getByRole('progressbar').props.accessibilityValue.now).toBe(100);
  });
});
