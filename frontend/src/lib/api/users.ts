import { get } from '@/lib/api/client';
import type { User } from '@/types/models';

export const userApi = {
  list: () => get<User[]>('/user/'),
};
