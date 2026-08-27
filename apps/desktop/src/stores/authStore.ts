import { create } from "zustand";
import { apiFetch } from "../lib/api";
import { setAccessToken } from "../lib/session";

export interface SessionUser {
  id: string;
  username: string;
  fullName: string;
  mustChangePassword: boolean;
  permissions: string[];
}

interface SessionResponse {
  accessToken: string;
  refreshToken: string;
  user: SessionUser;
}

interface AuthState {
  refreshToken: string | null;
  user: SessionUser | null;
  login: (username: string, password: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string, confirmPassword: string) => Promise<void>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  refreshToken: null,
  user: null,

  login: async (username, password) => {
    const session = await apiFetch<SessionResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
    setAccessToken(session.accessToken);
    set({ refreshToken: session.refreshToken, user: session.user });
  },

  changePassword: async (currentPassword, newPassword, confirmPassword) => {
    await apiFetch<void>("/auth/change-password", {
      method: "POST",
      body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
    });
    set((state) => (state.user ? { user: { ...state.user, mustChangePassword: false } } : state));
  },

  logout: async () => {
    const { refreshToken } = get();
    if (refreshToken) {
      await apiFetch<void>("/auth/logout", { method: "POST", body: JSON.stringify({ refreshToken }) }).catch(() => {});
    }
    setAccessToken(null);
    set({ refreshToken: null, user: null });
  },
}));
