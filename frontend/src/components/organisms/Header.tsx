'use client';

import { useState, useRef, useEffect } from 'react';
import { LogOut, User } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { MobileSidebar } from './MobileSidebar';

export function Header() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const initials = user?.name
    ? user.name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
    : 'U';

  // Close on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-es-neutral-200 bg-white px-4">
      <div className="flex items-center gap-2">
        <MobileSidebar />
      </div>

      <div className="relative" ref={menuRef}>
        <button
          onClick={() => setOpen(!open)}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-es-primary-100 text-xs font-semibold text-es-primary-800 outline-none ring-offset-2 focus-visible:ring-2 focus-visible:ring-es-primary-500"
          aria-label="User menu"
        >
          {initials}
        </button>

        {open && (
          <div className="absolute right-0 top-full mt-2 w-56 rounded-lg border border-es-neutral-200 bg-white py-1 shadow-lg z-50">
            <div className="px-3 py-2">
              <p className="text-sm font-medium">{user?.name}</p>
              <p className="text-xs text-es-neutral-500">{user?.email}</p>
            </div>
            <div className="h-px bg-es-neutral-200" />
            <button
              onClick={() => { setOpen(false); }}
              className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-es-neutral-50"
            >
              <User className="h-4 w-4" />
              Profile
            </button>
            <div className="h-px bg-es-neutral-200" />
            <button
              onClick={() => { setOpen(false); logout(); }}
              className="flex w-full items-center gap-2 px-3 py-2 text-sm text-es-danger-700 hover:bg-es-danger-50"
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
