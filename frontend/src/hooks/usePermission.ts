'use client';

import { useCallback } from 'react';
import { useAuthStore } from '@/stores/authStore';
import type { Permission } from '@/lib/permissions';

export function usePermission() {
  const { permissions, isOwner, isPlatformAdmin } = useAuthStore();

  const can = useCallback(
    (permission: Permission): boolean => {
      // Platform admin and school owner bypass all checks
      if (isPlatformAdmin || isOwner) return true;
      return permissions.includes(permission);
    },
    [permissions, isOwner, isPlatformAdmin]
  );

  const canAny = useCallback(
    (perms: Permission[]): boolean => perms.some((p) => can(p)),
    [can]
  );

  const canAll = useCallback(
    (perms: Permission[]): boolean => perms.every((p) => can(p)),
    [can]
  );

  return { can, canAny, canAll };
}
