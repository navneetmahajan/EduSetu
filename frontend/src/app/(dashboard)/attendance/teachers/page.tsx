'use client';

import { useState, useEffect } from 'react';
import { CheckCheck, X, Clock, Thermometer, Users, Save } from 'lucide-react';

import { PageHeader } from '@/components/molecules/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useBulkAttendance } from '@/hooks/useAttendance';
import { useTeachers } from '@/hooks/useTeachers';
import { usePermission } from '@/hooks/usePermission';
import { PERMISSIONS } from '@/lib/permissions';
import type { AttendanceStatus } from '@/lib/api/attendance';
import type { Teacher } from '@/types/models';

const STATUS_CONFIG: Record<
  AttendanceStatus,
  { label: string; short: string; selected: string; icon: React.ReactNode }
> = {
  PRESENT: {
    label: 'Present', short: 'P',
    selected: 'bg-green-100 text-green-700 border-green-300 font-semibold',
    icon: <CheckCheck className="size-3" />,
  },
  ABSENT: {
    label: 'Absent', short: 'A',
    selected: 'bg-red-100 text-red-700 border-red-300 font-semibold',
    icon: <X className="size-3" />,
  },
  LEAVE: {
    label: 'Leave', short: 'L',
    selected: 'bg-yellow-100 text-yellow-700 border-yellow-300 font-semibold',
    icon: <Clock className="size-3" />,
  },
  SICK: {
    label: 'Sick', short: 'S',
    selected: 'bg-orange-100 text-orange-700 border-orange-300 font-semibold',
    icon: <Thermometer className="size-3" />,
  },
};

const ALL_STATUSES: AttendanceStatus[] = ['PRESENT', 'ABSENT', 'LEAVE', 'SICK'];

interface AttendanceEntry { status: AttendanceStatus; notes: string; }

function TeacherRow({
  index, teacher, entry, onChange,
}: {
  index: number;
  teacher: Teacher;
  entry: AttendanceEntry;
  onChange: (teacherId: number, field: 'status' | 'notes', value: string) => void;
}) {
  return (
    <tr className="border-b transition-colors hover:bg-muted/20">
      <td className="px-4 py-2.5 text-sm text-muted-foreground w-10 text-center">{index + 1}</td>
      <td className="px-4 py-2.5">
        <span className="font-medium text-sm">{teacher.first_name} {teacher.last_name}</span>
      </td>
      <td className="px-4 py-2.5 text-sm text-muted-foreground">{teacher.department}</td>
      <td className="px-4 py-2.5">
        <div className="flex gap-1.5">
          {ALL_STATUSES.map((status) => {
            const config = STATUS_CONFIG[status];
            const isSelected = entry.status === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => onChange(teacher.id, 'status', status)}
                className={[
                  'inline-flex items-center gap-1 rounded border px-2 py-1 text-xs transition-all',
                  isSelected ? config.selected : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50',
                ].join(' ')}
              >
                {config.icon}
                <span>{config.short}</span>
              </button>
            );
          })}
        </div>
      </td>
      <td className="px-4 py-2.5">
        <input
          type="text"
          value={entry.notes}
          onChange={(e) => onChange(teacher.id, 'notes', e.target.value)}
          placeholder="Optional note..."
          className="w-full rounded border border-input bg-transparent px-2 py-1 text-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        />
      </td>
    </tr>
  );
}

function SummaryBar({ entries }: { entries: Record<number, AttendanceEntry> }) {
  const counts = Object.values(entries).reduce(
    (acc, e) => { acc[e.status] = (acc[e.status] ?? 0) + 1; return acc; },
    {} as Record<AttendanceStatus, number>,
  );
  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <div className="flex flex-wrap gap-3 text-sm">
      {ALL_STATUSES.map((status) => {
        const config = STATUS_CONFIG[status];
        const count = counts[status] ?? 0;
        return (
          <span key={status} className={['inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium border', count > 0 ? config.selected : 'text-muted-foreground border-border'].join(' ')}>
            {config.icon} {config.label}: {count}
          </span>
        );
      })}
      <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium border border-border text-muted-foreground">
        <Users className="size-3" /> Total: {total}
      </span>
    </div>
  );
}

export default function TeacherAttendancePage() {
  const { can } = usePermission();
  const canMark = can(PERMISSIONS.ATTENDANCE_CREATE);

  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [entries, setEntries] = useState<Record<number, AttendanceEntry>>({});

  const { data: teachers, isLoading } = useTeachers();
  const bulkAttendance = useBulkAttendance();

  const teacherList: Teacher[] = Array.isArray(teachers) ? teachers : [];

  // Initialize entries when teachers load or date changes
  useEffect(() => {
    if (teacherList.length === 0) return;
    const initial: Record<number, AttendanceEntry> = {};
    teacherList.forEach((t) => { initial[t.id] = { status: 'PRESENT', notes: '' }; });
    setEntries(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teachers, date]);

  function handleChange(teacherId: number, field: 'status' | 'notes', value: string) {
    setEntries((prev) => ({ ...prev, [teacherId]: { ...prev[teacherId], [field]: value } }));
  }

  function markAll(status: AttendanceStatus) {
    setEntries((prev) => {
      const updated = { ...prev };
      Object.keys(updated).forEach((k) => { updated[Number(k)] = { ...updated[Number(k)], status }; });
      return updated;
    });
  }

  function handleSave() {
    if (teacherList.length === 0) return;
    bulkAttendance.mutate({
      date,
      type: 'TEACHER',
      entries: Object.entries(entries).map(([id, e]) => ({
        teacher_id: Number(id),
        status: e.status,
        ...(e.notes.trim() ? { notes: e.notes.trim() } : {}),
      })),
    });
  }

  const hasEntries = Object.keys(entries).length > 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mark Teacher Attendance"
        description="Mark daily teacher attendance"
        breadcrumbs={[{ label: 'Attendance', href: '/attendance' }, { label: 'Teachers' }]}
      />

      {/* Date picker */}
      <Card>
        <CardContent className="pt-5">
          <div className="space-y-1.5 max-w-[200px]">
            <label htmlFor="teacher-att-date" className="text-sm font-medium leading-none">Date</label>
            <input
              id="teacher-att-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="flex h-8 rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
            />
          </div>
        </CardContent>
      </Card>

      {!canMark && (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground text-sm">
            You do not have permission to mark attendance.
          </CardContent>
        </Card>
      )}

      {canMark && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle className="text-base">All Teachers — {date}</CardTitle>
              {teacherList.length > 0 && (
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" className="text-green-700 border-green-300 hover:bg-green-50" onClick={() => markAll('PRESENT')}>
                    <CheckCheck className="mr-1.5 size-3.5" /> All Present
                  </Button>
                  <Button variant="outline" size="sm" className="text-red-700 border-red-300 hover:bg-red-50" onClick={() => markAll('ABSENT')}>
                    <X className="mr-1.5 size-3.5" /> All Absent
                  </Button>
                </div>
              )}
            </div>
            {hasEntries && <SummaryBar entries={entries} />}
          </CardHeader>

          <CardContent className="pt-0">
            {isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : teacherList.length === 0 ? (
              <div className="py-12 text-center text-sm text-muted-foreground">
                No teachers found.
              </div>
            ) : (
              <>
                <div className="overflow-x-auto rounded-lg border border-border">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/50">
                        <th className="px-4 py-2.5 text-center font-medium text-muted-foreground w-10">#</th>
                        <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Teacher</th>
                        <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Department</th>
                        <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Status</th>
                        <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Notes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {teacherList.map((teacher, i) => (
                        <TeacherRow
                          key={teacher.id}
                          index={i}
                          teacher={teacher}
                          entry={entries[teacher.id] ?? { status: 'PRESENT', notes: '' }}
                          onChange={handleChange}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mt-4 flex justify-end">
                  <Button onClick={handleSave} disabled={bulkAttendance.isPending || !hasEntries}>
                    <Save className="mr-1.5 size-4" />
                    {bulkAttendance.isPending ? 'Saving...' : 'Save Attendance'}
                  </Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
