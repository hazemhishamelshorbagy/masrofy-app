import { fireEvent, render, screen } from '@testing-library/react-native';

import { ApiRequestError } from '@/lib/api-client';

import { QueryStatus } from '../query-status';

const query = (error: unknown = null) => ({ isError: error !== null, error, refetch: jest.fn() });

describe('QueryStatus', () => {
  it('shows a spinner while loading', async () => {
    await render(<QueryStatus queries={[query()]} />);
    expect(screen.getByLabelText('Loading…')).toBeTruthy();
  });

  it('says the request failed and retries only the failed ones', async () => {
    const ok = query();
    const failed = query(new ApiRequestError(500, 'INTERNAL', 'x'));
    await render(<QueryStatus queries={[ok, failed]} />);
    expect(screen.getByText('This didn’t load')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(failed.refetch).toHaveBeenCalledTimes(1);
    expect(ok.refetch).not.toHaveBeenCalled();
  });

  it('tells you when you are offline', async () => {
    await render(<QueryStatus queries={[query(new ApiRequestError(0, 'NETWORK_ERROR', 'x'))]} />);
    expect(screen.getByText('You’re offline')).toBeTruthy();
    expect(screen.getByText('Can’t reach the server. Check your connection.')).toBeTruthy();
  });
});
