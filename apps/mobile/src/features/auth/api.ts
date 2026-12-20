import { type AuthResponse, authResponseSchema, type LoginInput, type RegisterInput, type User } from '@masrofy/shared';

import { apiRequest, refreshSession } from '@/lib/api-client';
import { secureStorage } from '@/lib/secure-storage';
import { useAuthStore } from '@/store/auth-store';

async function startSession(response: AuthResponse) {
  const data = authResponseSchema.parse(response);
  await secureStorage.setRefreshToken(data.refreshToken);
  useAuthStore.getState().setSession(data.user, data.accessToken);
}

export async function signIn(input: LoginInput) {
  await startSession(await apiRequest<AuthResponse>('/auth/login', { method: 'POST', body: input, auth: false }));
}

export async function signUp(input: RegisterInput) {
  await startSession(await apiRequest<AuthResponse>('/auth/register', { method: 'POST', body: input, auth: false }));
}

export async function signInWithGoogle(idToken: string) {
  await startSession(
    await apiRequest<AuthResponse>('/auth/google', { method: 'POST', body: { idToken }, auth: false }),
  );
}

export async function signOut() {
  const refreshToken = await secureStorage.getRefreshToken();
  if (refreshToken) {
    // Best effort: even if the server is unreachable, we still forget the tokens on this phone.
    await apiRequest('/auth/logout', { method: 'POST', body: { refreshToken }, auth: false }).catch(() => undefined);
  }
  await secureStorage.clear();
  useAuthStore.getState().setSignedOut();
}

/** On app start: if a refresh token is saved, get a fresh access token and load the user. */
export async function restoreSession() {
  const store = useAuthStore.getState();
  if (!(await refreshSession())) {
    store.setSignedOut();
    return;
  }
  try {
    const { user } = await apiRequest<{ user: User }>('/me');
    const accessToken = useAuthStore.getState().accessToken;
    if (accessToken) store.setSession(user, accessToken);
    else store.setSignedOut();
  } catch {
    store.setSignedOut();
  }
}
