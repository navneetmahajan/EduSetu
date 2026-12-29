'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { memberApi, type MemberListParams, type MobileLookup } from '@/lib/api/members';
import { STALE_TIMES } from '@/lib/constants';

export function useMembers(schoolId: number, params: MemberListParams = {}) {
  return useQuery({
    queryKey: ['members', schoolId, params],
    queryFn: () => memberApi.list(schoolId, params),
    enabled: !!schoolId,
    staleTime: STALE_TIMES.short,
  });
}

export function useAssignableRoles(schoolId: number) {
  return useQuery({
    queryKey: ['roles', schoolId],
    queryFn: () => memberApi.roles(schoolId),
    enabled: !!schoolId,
    staleTime: STALE_TIMES.medium,
  });
}

export function useAddMember(schoolId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: MobileLookup & { role_ids: number[] }) => memberApi.add(schoolId, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['members', schoolId] });
      toast.success('Member added. They need to sign in again to see the school.');
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdateMember(schoolId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: { role_ids?: number[]; is_active?: boolean } }) =>
      memberApi.update(schoolId, id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['members', schoolId] });
      toast.success('Member updated');
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useSetOwner(schoolId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: MobileLookup) => memberApi.setOwner(schoolId, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['members', schoolId] });
      // An owner who transfers ownership loses their own access
      qc.invalidateQueries({ queryKey: ['auth', 'permissions'] });
      toast.success('School owner updated');
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
