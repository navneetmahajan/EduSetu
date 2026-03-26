'use client';

import { useQuery } from '@tanstack/react-query';
import { userApi } from '@/lib/api/users';
import { STALE_TIMES } from '@/lib/constants';

export function useUsers() {
  return useQuery({
    queryKey: ['users', 'list'],
    queryFn: userApi.list,
    staleTime: STALE_TIMES.medium,
  });
}
