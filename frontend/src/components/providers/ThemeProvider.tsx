'use client';

import { useEffect } from 'react';
import { useAuthStore } from '@/stores/authStore';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const school = useAuthStore((state) => state.school);

  useEffect(() => {
    if (school?.accent_color) {
      document.documentElement.style.setProperty('--es-primary-800', school.accent_color);
    }
  }, [school]);

  return <>{children}</>;
}
