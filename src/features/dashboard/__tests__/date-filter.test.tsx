import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { DateFilter } from '../date-filter';

describe('DateFilter', () => {
  it('shows the active range on the trigger and hides the options until opened', async () => {
    const onChange = jest.fn();

    await render(<DateFilter value="7d" onChange={onChange} />);

    expect(screen.getByTestId('date-filter-trigger')).toBeTruthy();
    expect(screen.getByLabelText('Date range: Last 7 Days')).toBeTruthy();
    expect(screen.queryByLabelText('Last 30 Days')).toBeNull();
  });

  it('lists every range in the dropdown and reports the chosen one', async () => {
    const onChange = jest.fn();

    await render(<DateFilter value="today" onChange={onChange} />);

    await fireEvent.press(screen.getByTestId('date-filter-trigger'));

    for (const label of ['Today', 'Last 7 Days', 'Last 15 Days', 'Last 30 Days']) {
      expect(screen.getByLabelText(label)).toBeTruthy();
    }

    await fireEvent.press(screen.getByLabelText('Last 15 Days'));

    expect(onChange).toHaveBeenCalledWith('15d');
  });

  it('flags an in-flight update without hiding the trigger', async () => {
    await render(<DateFilter value="today" onChange={jest.fn()} isUpdating />);

    expect(screen.getByText('Updating…')).toBeTruthy();
    expect(screen.getByTestId('date-filter-trigger')).toBeTruthy();
  });
});
