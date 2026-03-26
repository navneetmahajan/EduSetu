import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { AuthUser, School } from '@/types/models';
import type { Permission } from '@/lib/permissions';

interface AuthState {
  // Persisted
  accessToken: string | null;
  user: AuthUser | null;

  // Session-only (re-derived after init)
  permissions: Permission[];
  isOwner: boolean;
  school: School | null;

  // Computed
  isAuthenticated: boolean;
  isPlatformAdmin: boolean;

  // Actions
  setAuth: (token: string, user: AuthUser) => void;
  clearAuth: () => void;
  setPermissions: (permissions: Permission[], isOwner: boolean) => void;
  setSchool: (school: School) => void;
  switchSchool: (schoolId: number) => void;
  initialize: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      accessToken: null,
      user: null,
      permissions: [],
      isOwner: false,
      school: null,
      isAuthenticated: false,
      isPlatformAdmin: false,

      setAuth: (token, user) => {
        set({
          accessToken: token,
          user,
          isAuthenticated: true,
          isPlatformAdmin: user.role === 'SUPERADMIN',
        });
        if (typeof document !== 'undefined') {
          document.cookie = 'edusetu-auth-hint=1; path=/; SameSite=Lax';
        }
      },

      clearAuth: () => {
        set({
          accessToken: null,
          user: null,
          permissions: [],
          isOwner: false,
          school: null,
          isAuthenticated: false,
          isPlatformAdmin: false,
        });
        if (typeof document !== 'undefined') {
          document.cookie = 'edusetu-auth-hint=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
        }
      },

      setPermissions: (permissions, isOwner) => set({ permissions, isOwner }),

      setSchool: (school) => set({ school }),

      switchSchool: (schoolId) => {
        const user = get().user;
        if (!user) return;
        set({
          user: { ...user, schoolId },
          permissions: [],
          isOwner: false,
        });
      },

      initialize: () => {
        const { accessToken, user } = get();
        if (accessToken && user) {
          set({
            isAuthenticated: true,
            isPlatformAdmin: user.role === 'SUPERADMIN',
          });
        }
      },
    }),
    {
      name: 'edusetu-auth',
      storage: createJSONStorage(() =>
        typeof window !== 'undefined'
          ? sessionStorage
          : { getItem: () => null, setItem: () => {}, removeItem: () => {} }
      ),
      // Never persist permissions — security sensitive, re-fetch on init
      partialize: (state) => ({
        accessToken: state.accessToken,
        user: state.user,
      }),
    }
  )
);
