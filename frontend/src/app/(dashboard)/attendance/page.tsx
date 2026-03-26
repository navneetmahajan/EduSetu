'use client';

import { useState, useEffect } from 'react';
import { CheckCheck, X, Clock, Thermometer, Users, Save } from 'lucide-react';

import { PageHeader } from '@/components/molecules/PageHeader';
import { FormSelect } from '@/components/molecules/FormSelect';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useBulkAttendance } from '@/hooks/useAttendance';
import { useAllClassrooms } from '@/hooks/useClassrooms';
import { useStudents } from '@/hooks/useStudents';
import { usePermission } from '@/hooks/usePermission';
import { PERMISSIONS } from '@/lib/permissions';
import type { AttendanceStatus } from '@/lib/api/attendance';
import type { Student } from '@/types/models';

// ─── Status config ────────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<
  AttendanceStatus,
  { label: string; short: string; selected: string; icon: React.ReactNode }
> = {
  PRESENT: {
    label: 'Present',
    short: 'P',
    selected: 'bg-green-100 text-green-700 border-green-300 font-semibold',
    icon: <CheckCheck className="size-3" />,
  },
  ABSENT: {
    label: 'Absent',
    short: 'A',
    selected: 'bg-red-100 text-red-700 border-red-300 font-semibold',
    icon: <X className="size-3" />,
  },
  LEAVE: {
    label: 'Leave',
    short: 'L',
    selected: 'bg-yellow-100 text-yellow-700 border-yellow-300 font-semibold',
    icon: <Clock className="size-3" />,
  },
  SICK: {
    label: 'Sick',
    short: 'S',
    selected: 'bg-orange-100 text-orange-700 border-orange-300 font-semibold',
    icon: <Thermometer className="size-3" />,
  },
};

const ALL_STATUSES: AttendanceStatus[] = ['PRESENT', 'ABSENT', 'LEAVE', 'SICK'];

// ─── Entry type ───────────────────────────────────────────────────────────────

interface AttendanceEntry {
  status: AttendanceStatus;
  notes: string;
}

// ─── Student Row ──────────────────────────────────────────────────────────────

interface StudentRowProps {
  index: number;
  student: Student;
  entry: AttendanceEntry;
  onChange: (studentId: number, field: 'status' | 'notes', value: string) => void;
}

function StudentRow({ index, student, entry, onChange }: StudentRowProps) {
  return (
    <tr className="border-b transition-colors hover:bg-muted/20">
      {/* Row number */}
      <td className="px-4 py-2.5 text-sm text-muted-foreground w-10 text-center">
        {index + 1}
      </td>

      {/* Student name */}
      <td className="px-4 py-2.5">
        <span className="font-medium text-sm">
          {student.first_name} {student.last_name}
        </span>
        {student.admission_number && (
          <span className="ml-2 text-xs text-muted-foreground font-mono">
            #{student.admission_number}
          </span>
        )}
      </td>

      {/* Status buttons */}
      <td className="px-4 py-2.5">
        <div className="flex gap-1.5">
          {ALL_STATUSES.map((status) => {
            const config = STATUS_CONFIG[status];
            const isSelected = entry.status === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => onChange(student.id, 'status', status)}
                className={[
                  'inline-flex items-center gap-1 rounded border px-2 py-1 text-xs transition-all',
                  isSelected
                    ? config.selected
                    : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50',
                ].join(' ')}
                aria-label={`Mark ${student.first_name} as ${config.label}`}
                aria-pressed={isSelected}
              >
                {config.icon}
                <span>{config.short}</span>
              </button>
            );
          })}
        </div>
      </td>

      {/* Notes input */}
      <td className="px-4 py-2.5">
        <input
          type="text"
          value={entry.notes}
          onChange={(e) => onChange(student.id, 'notes', e.target.value)}
          placeholder="Optional note..."
          className="w-full rounded border border-input bg-transparent px-2 py-1 text-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        />
      </td>
    </tr>
  );
}

// ─── Summary bar ─────────────────────────────────────────────────────────────

function AttendanceSummary({ entries }: { entries: Record<number, AttendanceEntry> }) {
  const counts = Object.values(entries).reduce(
    (acc, e) => {
      acc[e.status] = (acc[e.status] ?? 0) + 1;
      return acc;
    },
    {} as Record<AttendanceStatus, number>,
  );

  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <div className="flex flex-wrap gap-3 text-sm">
      {ALL_STATUSES.map((status) => {
        const config = STATUS_CONFIG[status];
        const count = counts[status] ?? 0;
        return (
          <span
            key={status}
            className={[
              'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium border',
              count > 0 ? config.selected : 'text-muted-foreground border-border',
            ].join(' ')}
          >
            {config.icon}
            {config.label}: {count}
          </span>
        );
      })}
      <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium border border-border text-muted-foreground">
        <Users className="size-3" />
        Total: {total}
      </span>
    </div>
  );
}

// ─── Loading skeleton ────────────────────────────────────────────────────────

function AttendanceGridSkeleton() {
  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-muted/50">
            <th className="px-4 py-2.5 text-left font-medium text-muted-foreground w-10">#</th>
            <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Student</th>
            <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Status</th>
            <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Notes</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: 8 }).map((_, i) => (
            <tr key={i} className="border-b">
              <td className="px-4 py-3"><Skeleton className="h-4 w-6" /></td>
              <td className="px-4 py-3"><Skeleton className="h-4 w-40" /></td>
              <td className="px-4 py-3"><Skeleton className="h-7 w-48" /></td>
              <td className="px-4 py-3"><Skeleton className="h-6 w-32" /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function MarkAttendancePage() {
  const { can } = usePermission();
  const canMark = can(PERMISSIONS.ATTENDANCE_CREATE);

  // Controls
  const [date, setDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [classroomId, setClassroomId] = useState('');

  // Attendance state: Record<student_id, AttendanceEntry>
  const [entries, setEntries] = useState<Record<number, AttendanceEntry>>({});

  // Data fetching
  const { data: classroomsData } = useAllClassrooms();
  const { data: studentsData, isLoading: studentsLoading } = useStudents(
    classroomId
      ? { classroom_id: Number(classroomId), limit: 200 }
      : {},
  );
  const bulkAttendance = useBulkAttendance();

  const classroomOptions = (classroomsData?.data ?? []).map((c) => ({
    value: String(c.id),
    label: `${c.name} ${c.section}`,
  }));

  const selectedClassroom = (classroomsData?.data ?? []).find(
    (c) => String(c.id) === classroomId,
  );

  const students: Student[] = studentsData?.data ?? [];

  // Reset entries when classroom or date changes — default all to PRESENT
  useEffect(() => {
    if (!classroomId) {
      setEntries({});
      return;
    }
    if (students.length === 0) return;

    const initial: Record<number, AttendanceEntry> = {};
    students.forEach((s) => {
      initial[s.id] = { status: 'PRESENT', notes: '' };
    });
    setEntries(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classroomId, date, studentsData]);

  function handleEntryChange(
    studentId: number,
    field: 'status' | 'notes',
    value: string,
  ) {
    setEntries((prev) => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        [field]: value,
      },
    }));
  }

  function markAll(status: AttendanceStatus) {
    setEntries((prev) => {
      const updated = { ...prev };
      Object.keys(updated).forEach((key) => {
        const id = Number(key);
        updated[id] = { ...updated[id], status };
      });
      return updated;
    });
  }

  function handleSave() {
    if (!classroomId || students.length === 0) return;

    const payload = {
      date,
      type: 'STUDENT' as const,
      classroom_id: Number(classroomId),
      entries: Object.entries(entries).map(([studentId, entry]) => ({
        student_id: Number(studentId),
        status: entry.status,
        ...(entry.notes.trim() ? { notes: entry.notes.trim() } : {}),
      })),
    };

    bulkAttendance.mutate(payload);
  }

  const hasEntries = Object.keys(entries).length > 0;
  const showGrid = !!classroomId && !studentsLoading && students.length > 0;
  const showEmpty = !!classroomId && !studentsLoading && students.length === 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mark Attendance"
        description="Mark daily student attendance by classroom"
        breadcrumbs={[{ label: 'Attendance' }]}
      />

      {/* Controls bar */}
      <Card>
        <CardContent className="pt-5">
          <div className="flex flex-wrap items-end gap-4">
            {/* Date picker */}
            <div className="space-y-1.5 min-w-[160px]">
              <label
                htmlFor="attendance-date"
                className="text-sm font-medium leading-none"
              >
                Date
              </label>
              <input
                id="attendance-date"
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setClassroomId('');
                }}
                className="flex h-8 rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
              />
            </div>

            {/* Classroom dropdown */}
            <div className="min-w-[200px]">
              <FormSelect
                label="Classroom"
                name="classroom"
                value={classroomId}
                onChange={(val) => setClassroomId(val)}
                options={classroomOptions}
                placeholder="Select classroom..."
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Permission guard */}
      {!canMark && (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground text-sm">
            You do not have permission to mark attendance.
          </CardContent>
        </Card>
      )}

      {/* Attendance grid */}
      {canMark && classroomId && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle className="text-base">
                {selectedClassroom
                  ? `${selectedClassroom.name} ${selectedClassroom.section}`
                  : 'Classroom'}{' '}
                — {date}
              </CardTitle>

              {/* Quick actions */}
              {showGrid && (
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-green-700 border-green-300 hover:bg-green-50"
                    onClick={() => markAll('PRESENT')}
                  >
                    <CheckCheck className="mr-1.5 size-3.5" />
                    All Present
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-red-700 border-red-300 hover:bg-red-50"
                    onClick={() => markAll('ABSENT')}
                  >
                    <X className="mr-1.5 size-3.5" />
                    All Absent
                  </Button>
                </div>
              )}
            </div>

            {/* Summary strip */}
            {showGrid && <AttendanceSummary entries={entries} />}
          </CardHeader>

          <CardContent className="pt-0">
            {studentsLoading ? (
              <AttendanceGridSkeleton />
            ) : showEmpty ? (
              <div className="py-12 text-center text-sm text-muted-foreground">
                No students found in this classroom.
              </div>
            ) : showGrid ? (
              <>
                <div className="overflow-x-auto rounded-lg border border-border">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/50">
                        <th className="px-4 py-2.5 text-left font-medium text-muted-foreground w-10 text-center">
                          #
                        </th>
                        <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">
                          Student
                        </th>
                        <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">
                          Status
                        </th>
                        <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">
                          Notes
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {students.map((student, i) => (
                        <StudentRow
                          key={student.id}
                          index={i}
                          student={student}
                          entry={entries[student.id] ?? { status: 'PRESENT', notes: '' }}
                          onChange={handleEntryChange}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Save footer */}
                <div className="mt-4 flex justify-end">
                  <Button
                    onClick={handleSave}
                    disabled={bulkAttendance.isPending || !hasEntries}
                  >
                    <Save className="mr-1.5 size-4" />
                    {bulkAttendance.isPending ? 'Saving...' : 'Save Attendance'}
                  </Button>
                </div>
              </>
            ) : null}
          </CardContent>
        </Card>
      )}

      {/* Prompt when no classroom selected */}
      {canMark && !classroomId && (
        <div className="rounded-lg border border-dashed border-border py-16 text-center text-sm text-muted-foreground">
          Select a date and classroom above to begin marking attendance.
        </div>
      )}
    </div>
  );
}
