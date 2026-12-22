import { useAuthStore } from '@/store/auth-store';

import { restoreSession, signIn, signOut } from '../api';

jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    getItemAsync: jest.fn(async (key: string) => store.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => void store.set(key, value)),
    deleteItemAsync: jest.fn(async (key: string) => void store.delete(key)),
  };
});

const user = {
  id: 'u1',
  email: 'ahmed@example.com',
  name: 'Ahmed',
  baseCurrency: 'EGP',
  hasPassword: true,
  hasGoogle: false,
  onboardedAt: null,
  safeToSpendFloorMinor: null,
  inflationRateBps: null,
  faithLayerEnabled: false,
  createdAt: '2026-12-20T00:00:00.000Z',
};

function jsonResponse(status: number, body: unknown) {
  return Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
}

describe('auth flow', () => {
  const fetchMock = jest.fn();
  beforeEach(() => {
    fetchMock.mockReset();
    globalThis.fetch = fetchMock;
    useAuthStore.setState({ status: 'loading', user: null, accessToken: null });
  });

  it('signs in, then restores the session with the saved refresh token', async () => {
    fetchMock.mockReturnValueOnce(jsonResponse(200, { user, accessToken: 'a1', refreshToken: 'refresh-token-1' }));
    await signIn({ email: user.email, password: 'secret123' });
    expect(useAuthStore.getState()).toMatchObject({ status: 'signedIn', accessToken: 'a1' });

    // App restarts: memory is empty, but the refresh token is in secure storage.
    useAuthStore.setState({ status: 'loading', user: null, accessToken: null });
    fetchMock
      .mockReturnValueOnce(jsonResponse(200, { accessToken: 'a2', refreshToken: 'refresh-token-2' }))
      .mockReturnValueOnce(jsonResponse(200, { user }));
    await restoreSession();
    expect(useAuthStore.getState()).toMatchObject({ status: 'signedIn', accessToken: 'a2' });
    expect(fetchMock.mock.calls[1]?.[1]?.body).toContain('refresh-token-1');
  });

  it('signs out even when the server is unreachable', async () => {
    fetchMock.mockReturnValueOnce(jsonResponse(200, { user, accessToken: 'a1', refreshToken: 'refresh-token-1' }));
    await signIn({ email: user.email, password: 'secret123' });
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    await signOut();
    expect(useAuthStore.getState().status).toBe('signedOut');

    await restoreSession(); // nothing saved any more
    expect(useAuthStore.getState().status).toBe('signedOut');
  });
});
