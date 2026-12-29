'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  CalendarCheck,
  School,
  BookOpen,
  ClipboardList,
  Clock,
  IndianRupee,
  Bus,
  CalendarDays,
  Megaphone,
  Settings,
  Menu,
  UserCog,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { usePermission } from '@/hooks/usePermission';
import { PERMISSIONS } from '@/lib/permissions';
import { useAuthStore } from '@/stores/authStore';
import { Sheet, SheetContent, SheetTrigger, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Separator } from '@/components/ui/separator';
import type { Permission } from '@/lib/permissions';

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  permission?: Permission;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', href: '/', icon: <LayoutDashboard className="h-5 w-5" /> },
  { label: 'Students', href: '/students', icon: <Users className="h-5 w-5" />, permission: PERMISSIONS.STUDENT_LIST },
  { label: 'Teachers', href: '/teachers', icon: <GraduationCap className="h-5 w-5" />, permission: PERMISSIONS.TEACHER_LIST },
  { label: 'Classrooms', href: '/classrooms', icon: <School className="h-5 w-5" />, permission: PERMISSIONS.CLASSROOM_LIST },
  { label: 'Attendance', href: '/attendance', icon: <CalendarCheck className="h-5 w-5" />, permission: PERMISSIONS.ATTENDANCE_LIST },
  { label: 'Subjects', href: '/subjects', icon: <BookOpen className="h-5 w-5" />, permission: PERMISSIONS.SUBJECT_LIST },
  { label: 'Exams', href: '/exams', icon: <ClipboardList className="h-5 w-5" />, permission: PERMISSIONS.EXAM_LIST },
  { label: 'Timetable', href: '/timetable', icon: <Clock className="h-5 w-5" />, permission: PERMISSIONS.TIMETABLE_LIST },
  { label: 'Fees', href: '/fees', icon: <IndianRupee className="h-5 w-5" />, permission: PERMISSIONS.FEE_TEMPLATE_LIST },
  { label: 'Transport', href: '/transport', icon: <Bus className="h-5 w-5" />, permission: PERMISSIONS.BUS_LIST },
  { label: 'Events', href: '/events', icon: <CalendarDays className="h-5 w-5" />, permission: PERMISSIONS.EVENT_LIST },
  { label: 'Notices', href: '/notices', icon: <Megaphone className="h-5 w-5" />, permission: PERMISSIONS.NOTICE_LIST },
  { label: 'Members', href: '/members', icon: <UserCog className="h-5 w-5" />, permission: PERMISSIONS.MEMBER_LIST },
  { label: 'Settings', href: '/settings', icon: <Settings className="h-5 w-5" />, permission: PERMISSIONS.SCHOOL_UPDATE },
];

export function MobileSidebar() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const { can } = usePermission();
  const school = useAuthStore((s) => s.school);

  const visibleItems = NAV_ITEMS.filter((item) => !item.permission || can(item.permission));

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <button className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-es-neutral-600 hover:bg-es-neutral-100 lg:hidden" aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </button>
        }
      />
      <SheetContent side="left" className="w-72 p-0">
        <SheetHeader className="border-b border-es-neutral-200 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-es-primary-800">
              <GraduationCap className="h-4 w-4 text-white" />
            </div>
            <SheetTitle className="text-sm font-semibold text-es-neutral-900">
              {school?.name ?? 'EduSetu'}
            </SheetTitle>
          </div>
        </SheetHeader>
        <nav className="space-y-1 px-2 py-3">
          {visibleItems.map((item) => {
            const isActive = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-es-primary-100 text-es-primary-800'
                    : 'text-es-neutral-600 hover:bg-es-neutral-100 hover:text-es-neutral-900'
                )}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <Separator />
      </SheetContent>
    </Sheet>
  );
}
