import type { User } from '@masrofy/shared';
import { create } from 'zustand';

type Status = 'loading' | 'signedOut' | 'signedIn';

type AuthState = {
  status: Status;
  user: User | null;
  /** Kept in memory only; it expires after ~15 minutes anyway. */
  accessToken: string | null;
  setSession: (user: User, accessToken: string) => void;
  setAccessToken: (accessToken: string) => void;
  /** e.g. after onboarding or a profile change. */
  setUser: (user: User) => void;
  setSignedOut: () => void;
};

export const useAuthStore = create<AuthState>((set) => ({
  status: 'loading',
  user: null,
  accessToken: null,
  setSession: (user, accessToken) => set({ status: 'signedIn', user, accessToken }),
  setAccessToken: (accessToken) => set({ accessToken }),
  setUser: (user) => set({ user }),
  setSignedOut: () => set({ status: 'signedOut', user: null, accessToken: null }),
}));
