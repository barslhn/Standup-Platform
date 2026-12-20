import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { isDemoToken } from "@/lib/demo-token";
import type { User } from "@/core/types";

interface AuthState {
  user: User | null;
  token: string | null;
  _hasHydrated: boolean;
  setHasHydrated: (state: boolean) => void;
  login: (user: User, token: string) => void;
  logout: () => void;
  isAuthenticated: () => boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      _hasHydrated: false,
      setHasHydrated: (state) => set({ _hasHydrated: state }),
      login: (user, token) => set({ user, token }),
      logout: () => set({ user: null, token: null }),
      isAuthenticated: () => !!get().token,
    }),
    {
      name: "auth-storage",
      storage: createJSONStorage(() => ({
        getItem: (name) => sessionStorage.getItem("demo-auth-storage") ?? localStorage.getItem(name),
        setItem: (name, value) => {
          const token = (JSON.parse(value) as { state?: { token?: string } }).state?.token;
          if (isDemoToken(token)) {
            sessionStorage.setItem("demo-auth-storage", value);
            localStorage.removeItem(name);
          } else {
            sessionStorage.removeItem("demo-auth-storage");
            localStorage.setItem(name, value);
          }
        },
        removeItem: (name) => {
          sessionStorage.removeItem("demo-auth-storage");
          localStorage.removeItem(name);
        },
      })),
      partialize: (state) => ({ user: state.user, token: state.token }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);
