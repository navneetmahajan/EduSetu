'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { usePathname, useRouter } from 'next/navigation';
import { authApi } from '@/lib/api/auth';
import { useAuthStore } from '@/stores/authStore';

const PUBLIC_PATHS = ['/login', '/register'];

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const initialize = useAuthStore((state) => state.initialize);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const user = useAuthStore((state) => state.user);
  const setPermissions = useAuthStore((state) => state.setPermissions);
  const [ready, setReady] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    initialize();
    setReady(true);
  }, [initialize]);

  // Permissions are never persisted, so load them on sign-in and after a refresh
  const { data: resolved } = useQuery({
    queryKey: ['auth', 'permissions', user?.id, user?.schoolId],
    queryFn: authApi.permissions,
    enabled: isAuthenticated && !!user,
  });

  useEffect(() => {
    if (resolved) setPermissions(resolved.permissions, resolved.isOwner);
  }, [resolved, setPermissions]);

  useEffect(() => {
    // Wait for the stored session, or every page refresh would redirect to login
    if (!ready) return;
    const isPublic = PUBLIC_PATHS.some((p) => pathname.startsWith(p));
    if (!isAuthenticated && !isPublic) {
      router.push(`/login?redirect=${encodeURIComponent(pathname)}`);
    }
  }, [ready, isAuthenticated, pathname, router]);

  return <>{children}</>;
}
