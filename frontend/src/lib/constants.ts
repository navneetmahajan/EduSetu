export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4200/api';

export const PAGINATION_DEFAULTS = {
  page: 1,
  limit: 20,
} as const;

export const STALE_TIMES = {
  short: 1 * 60 * 1000,   // 1 min
  medium: 5 * 60 * 1000,  // 5 min
  long: 30 * 60 * 1000,   // 30 min
} as const;
