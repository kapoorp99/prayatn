import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type {
  AuthSessionDto,
  SetupStatusDto,
  UserDto,
} from '@prayatn/shared-types';
import { apiFetch } from '../lib/http-client';

interface AuthState {
  user: UserDto | null;
  accessToken: string | null;
  refreshToken: string | null;
  initialized: boolean;
  setupAvailable: boolean | null;
  setSession: (session: AuthSessionDto) => void;
  bootstrap: () => Promise<void>;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<boolean>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      initialized: false,
      setupAvailable: null,
      setSession: (session) =>
        set({
          user: session.user,
          accessToken: session.accessToken,
          refreshToken: session.refreshToken,
        }),
      bootstrap: async () => {
        const setupStatus = await apiFetch<SetupStatusDto>('/setup/status');
        const accessToken = get().accessToken;

        if (!accessToken) {
          set({ initialized: true, setupAvailable: setupStatus.available });
          return;
        }

        try {
          const user = await apiFetch<UserDto>('/users/me', { accessToken });
          set({
            user,
            initialized: true,
            setupAvailable: setupStatus.available,
          });
        } catch {
          const refreshed = await get().refreshSession();
          set({ initialized: true, setupAvailable: setupStatus.available });
          if (!refreshed) {
            set({ user: null, accessToken: null, refreshToken: null });
          }
        }
      },
      login: async (username, password) => {
        const session = await apiFetch<AuthSessionDto>('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ username, password }),
        });
        get().setSession(session);
      },
      logout: async () => {
        const refreshToken = get().refreshToken;
        try {
          await apiFetch('/auth/logout', {
            method: 'POST',
            body: JSON.stringify({ refreshToken }),
          });
        } finally {
          set({ user: null, accessToken: null, refreshToken: null });
        }
      },
      refreshSession: async () => {
        const refreshToken = get().refreshToken;
        if (!refreshToken) {
          return false;
        }

        try {
          const session = await apiFetch<AuthSessionDto>('/auth/refresh', {
            method: 'POST',
            body: JSON.stringify({ refreshToken }),
          });
          get().setSession(session);
          return true;
        } catch {
          return false;
        }
      },
    }),
    {
      name: 'prayatn-auth',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
      }),
    },
  ),
);
