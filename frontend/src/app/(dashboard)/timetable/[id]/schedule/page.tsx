'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { CheckCircle2, CalendarDays } from 'lucide-react';

import { PageHeader } from '@/components/molecules/PageHeader';
import { FormSelect } from '@/components/molecules/FormSelect';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useTimetable, useTimetableView, useSetClassroomSchedule } from '@/hooks/useTimetable';
import { useAllClassrooms } from '@/hooks/useClassrooms';
import { useTeachers } from '@/hooks/useTeachers';
import { useSubjects } from '@/hooks/useSubjects';
import type { DayOfWeek, ScheduleEntry } from '@/lib/api/timetable';
import type { Teacher } from '@/types/models';

// ─── Constants ───────────────────────────────────────────────────────────────

const DAY_LABELS: Record<DayOfWeek, string> = {
  MONDAY: 'Monday',
  TUESDAY: 'Tuesday',
  WEDNESDAY: 'Wednesday',
  THURSDAY: 'Thursday',
  FRIDAY: 'Friday',
  SATURDAY: 'Saturday',
  SUNDAY: 'Sunday',
};

// ─── Cell value key ───────────────────────────────────────────────────────────

function cellKey(periodNumber: number, day: DayOfWeek, field: 'subject' | 'teacher') {
  return `${periodNumber}__${day}__${field}`;
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function SetSchedulePage() {
  const params = useParams();
  const router = useRouter();

  const timetableId = Number(params.id);

  const [selectedClassroomId, setSelectedClassroomId] = useState('');
  const [cellValues, setCellValues] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);

  const { data: timetable, isLoading: timetableLoading } = useTimetable(timetableId);
  const { data: classroomsData } = useAllClassrooms();
  const { data: teachersData } = useTeachers();
  const { data: subjectsData, isLoading: subjectsLoading } = useSubjects(
    selectedClassroomId ? { class_id: Number(selectedClassroomId) } : {},
  );
  const { data: currentView, isFetching: viewLoading } = useTimetableView(
    timetableId,
    selectedClassroomId ? { classroom_id: Number(selectedClassroomId) } : {},
  );
  const setSchedule = useSetClassroomSchedule();

  useEffect(() => {
    setSaved(false);
  }, [selectedClassroomId]);

  // Start from the saved schedule: saving replaces the classroom's whole week,
  // so a blank grid would wipe every class the user did not re-enter.
  useEffect(() => {
    const cells: Record<string, string> = {};
    for (const [day, slots] of Object.entries(currentView?.grid ?? {})) {
      for (const slot of slots) {
        if (!slot.entry?.subject || !slot.entry.teacher) continue;
        cells[cellKey(slot.period_number, day as DayOfWeek, 'subject')] = String(slot.entry.subject.id);
        cells[cellKey(slot.period_number, day as DayOfWeek, 'teacher')] = String(slot.entry.teacher.id);
      }
    }
    setCellValues(cells);
  }, [currentView]);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const classrooms = (classroomsData as any)?.data ?? (Array.isArray(classroomsData) ? classroomsData : []);
  const classroomOptions = classrooms.map((c: { id: number; name: string; section: string }) => ({
    value: String(c.id),
    label: `${c.name} ${c.section}`,
  }));

  const teachers: Teacher[] = Array.isArray(teachersData) ? teachersData : [];
  const teacherOptions = teachers.map((t) => ({
    value: String(t.id),
    label: `${t.first_name} ${t.last_name}`,
  }));

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const subjects = (subjectsData as any)?.data ?? (Array.isArray(subjectsData) ? subjectsData : []);
  const subjectOptions = subjects.map((s: { id: number; subject_catalog?: { name: string } }) => ({
    value: String(s.id),
    label: s.subject_catalog?.name ?? `Subject ${s.id}`,
  }));

  const workingDays: DayOfWeek[] = timetable?.working_days ?? [];
  const sortedPeriods = [...(timetable?.periods ?? [])].sort(
    (a, b) => a.period_number - b.period_number,
  );
  const classPeriods = sortedPeriods.filter((p) => !p.is_break);

  function handleCellChange(periodNumber: number, day: DayOfWeek, field: 'subject' | 'teacher', value: string) {
    setCellValues((prev) => ({
      ...prev,
      [cellKey(periodNumber, day, field)]: value,
    }));
    setSaved(false);
  }

  function handleSubmit() {
    if (!selectedClassroomId) return;

    const entries: ScheduleEntry[] = [];

    for (const period of classPeriods) {
      for (const day of workingDays) {
        const subjectId = cellValues[cellKey(period.period_number, day, 'subject')];
        const teacherId = cellValues[cellKey(period.period_number, day, 'teacher')];

        // Only include cells with both subject and teacher set
        if (subjectId && teacherId) {
          entries.push({
            classroom_id: Number(selectedClassroomId),
            period_number: period.period_number,
            day_of_week: day,
            teacher_id: Number(teacherId),
            subject_id: Number(subjectId),
          });
        }
      }
    }

    setSchedule.mutate(
      {
        id: timetableId,
        data: {
          classroom_id: Number(selectedClassroomId),
          entries,
        },
      },
      {
        onSuccess: () => setSaved(true),
      },
    );
  }

  if (timetableLoading) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-8 w-72" />
        </div>
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (!timetable) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <CalendarDays className="mb-4 size-12 text-muted-foreground/40" />
        <h2 className="text-lg font-semibold">Timetable not found</h2>
        <Button className="mt-4" variant="outline" onClick={() => router.push('/timetable')}>
          Back to Timetables
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Set Schedule"
        description={`Configure classroom schedule for ${timetable.name}`}
        breadcrumbs={[
          { label: 'Timetable', href: '/timetable' },
          { label: timetable.name, href: `/timetable/${timetableId}` },
          { label: 'Set Schedule' },
        ]}
      />

      {/* ── Step 1: Select Classroom ── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Step 1 — Select Classroom</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="max-w-xs">
            <FormSelect
              label="Classroom"
              name="schedule_classroom_id"
              value={selectedClassroomId}
              onChange={setSelectedClassroomId}
              options={classroomOptions}
              placeholder="Choose classroom..."
              required
            />
          </div>
        </CardContent>
      </Card>

      {/* ── Step 2: Grid Form ── */}
      {selectedClassroomId && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Step 2 — Assign Subjects &amp; Teachers</CardTitle>
          </CardHeader>
          <CardContent>
            {subjectsLoading || viewLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
              </div>
            ) : classPeriods.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No class periods defined in this timetable.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="bg-muted/50">
                      <th className="border border-border px-3 py-2.5 text-left text-xs font-medium text-muted-foreground">
                        Period
                      </th>
                      {workingDays.map((day) => (
                        <th
                          key={day}
                          className="border border-border px-3 py-2.5 text-center text-xs font-medium text-muted-foreground"
                        >
                          {DAY_LABELS[day]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {classPeriods.map((period) => (
                      <tr key={period.id} className="hover:bg-muted/20">
                        <td className="border border-border px-3 py-2 text-xs font-medium text-muted-foreground">
                          <div className="font-semibold">P{period.period_number}</div>
                          <div className="font-mono">{period.start_time}–{period.end_time}</div>
                        </td>
                        {workingDays.map((day) => (
                          <td key={day} className="border border-border px-2 py-2 align-top">
                            <div className="space-y-1.5 min-w-[140px]">
                              <FormSelect
                                label=""
                                name={cellKey(period.period_number, day, 'subject')}
                                value={cellValues[cellKey(period.period_number, day, 'subject')] ?? ''}
                                onChange={(val) =>
                                  handleCellChange(period.period_number, day, 'subject', val)
                                }
                                options={subjectOptions}
                                placeholder="Subject..."
                              />
                              <FormSelect
                                label=""
                                name={cellKey(period.period_number, day, 'teacher')}
                                value={cellValues[cellKey(period.period_number, day, 'teacher')] ?? ''}
                                onChange={(val) =>
                                  handleCellChange(period.period_number, day, 'teacher', val)
                                }
                                options={teacherOptions}
                                placeholder="Teacher..."
                              />
                            </div>
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {classPeriods.length > 0 && (
              <div className="mt-6 flex items-center justify-between">
                <p className="text-xs text-muted-foreground">
                  Only cells with both subject and teacher filled will be saved.
                </p>
                <div className="flex items-center gap-3">
                  {saved && (
                    <span className="flex items-center gap-1.5 text-sm text-green-600">
                      <CheckCircle2 className="size-4" />
                      Schedule saved
                    </span>
                  )}
                  <Button
                    variant="outline"
                    onClick={() => router.push(`/timetable/${timetableId}`)}
                  >
                    View Timetable
                  </Button>
                  <Button
                    onClick={handleSubmit}
                    disabled={setSchedule.isPending || viewLoading || !currentView}
                  >
                    {setSchedule.isPending ? 'Saving...' : 'Save Schedule'}
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {!selectedClassroomId && (
        <p className="text-sm text-muted-foreground">
          Select a classroom above to configure its schedule.
        </p>
      )}
    </div>
  );
}
