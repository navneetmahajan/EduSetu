'use client';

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
  ChevronLeft,
  ChevronRight,
  Building2,
  BookMarked,
  UserCog,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { usePermission } from '@/hooks/usePermission';
import { PERMISSIONS } from '@/lib/permissions';
import { useSidebarStore } from '@/stores/sidebarStore';
import { useAuthStore } from '@/stores/authStore';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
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
];

const BOTTOM_ITEMS: NavItem[] = [
  { label: 'Members', href: '/members', icon: <UserCog className="h-5 w-5" />, permission: PERMISSIONS.MEMBER_LIST },
  { label: 'Settings', href: '/settings', icon: <Settings className="h-5 w-5" />, permission: PERMISSIONS.SCHOOL_UPDATE },
];

const PLATFORM_NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', href: '/platform', icon: <LayoutDashboard className="h-5 w-5" /> },
  { label: 'Schools', href: '/platform/schools', icon: <Building2 className="h-5 w-5" /> },
  { label: 'Subject Catalog', href: '/platform/subject-catalog', icon: <BookMarked className="h-5 w-5" /> },
];

function NavLink({ item, collapsed }: { item: NavItem; collapsed: boolean }) {
  const pathname = usePathname();
  const isActive =
    item.href === '/' || item.href === '/platform'
      ? pathname === item.href
      : pathname.startsWith(item.href);

  const link = (
    <Link
      href={item.href}
      className={cn(
        'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
        isActive
          ? 'bg-es-primary-100 text-es-primary-800'
          : 'text-es-neutral-600 hover:bg-es-neutral-100 hover:text-es-neutral-900',
        collapsed && 'justify-center px-2'
      )}
      aria-current={isActive ? 'page' : undefined}
    >
      {item.icon}
      {!collapsed && <span>{item.label}</span>}
    </Link>
  );

  if (collapsed) {
    return (
      <Tooltip>
        <TooltipTrigger render={<span className="block">{link}</span>} />
        <TooltipContent side="right">{item.label}</TooltipContent>
      </Tooltip>
    );
  }

  return link;
}

export function Sidebar() {
  const { can } = usePermission();
  const { collapsed, toggle } = useSidebarStore();
  const school = useAuthStore((s) => s.school);
  const isPlatformAdmin = useAuthStore((s) => s.isPlatformAdmin);

  const visibleItems = isPlatformAdmin
    ? PLATFORM_NAV_ITEMS
    : NAV_ITEMS.filter((item) => !item.permission || can(item.permission));
  const visibleBottom = isPlatformAdmin
    ? []
    : BOTTOM_ITEMS.filter((item) => !item.permission || can(item.permission));

  return (
    <aside
      className={cn(
        'hidden h-screen flex-col border-r border-es-neutral-200 bg-white transition-all duration-200 lg:flex',
        collapsed ? 'w-16' : 'w-60'
      )}
    >
      {/* School branding */}
      <div className={cn('flex h-14 items-center gap-3 border-b border-es-neutral-200 px-3', collapsed && 'justify-center')}>
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-es-primary-800">
          <GraduationCap className="h-4 w-4 text-white" />
        </div>
        {!collapsed && (
          <span className="truncate text-sm font-semibold text-es-neutral-900">
            {school?.name ?? (isPlatformAdmin ? 'EduSetu Platform' : 'EduSetu')}
          </span>
        )}
      </div>

      {/* Nav links */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-2 py-3">
        {visibleItems.map((item) => (
          <NavLink key={item.href} item={item} collapsed={collapsed} />
        ))}
      </nav>

      {/* Bottom section */}
      {visibleBottom.length > 0 && (
        <div className="px-2 pb-2">
          <Separator className="mb-2" />
          {visibleBottom.map((item) => (
            <NavLink key={item.href} item={item} collapsed={collapsed} />
          ))}
        </div>
      )}

      {/* Collapse toggle */}
      <div className="border-t border-es-neutral-200 p-2">
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={toggle}
          className="w-full"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </Button>
      </div>
    </aside>
  );
}
