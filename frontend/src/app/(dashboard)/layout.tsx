'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Sidebar } from '@/components/organisms/Sidebar';
import { Header } from '@/components/organisms/Header';
import { useAuthStore } from '@/stores/authStore';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isPlatformAdmin = useAuthStore((s) => s.isPlatformAdmin);

  useEffect(() => {
    if (isPlatformAdmin && pathname === '/') {
      router.replace('/platform');
    } else if (!isPlatformAdmin && pathname.startsWith('/platform')) {
      router.replace('/');
    }
  }, [isPlatformAdmin, pathname, router]);

  return (
    <TooltipProvider delay={0}>
      <div className="flex h-screen overflow-hidden bg-es-neutral-50">
        <Sidebar />
        <div className="flex flex-1 flex-col overflow-hidden">
          <Header />
          <main className="flex-1 overflow-y-auto p-4 md:p-6">{children}</main>
        </div>
      </div>
    </TooltipProvider>
  );
}
