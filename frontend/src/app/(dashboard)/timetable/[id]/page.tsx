'use client';

import { useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { CalendarDays, Trash2, Zap, LayoutGrid } from 'lucide-react';

import { PageHeader } from '@/components/molecules/PageHeader';
import { FormSelect } from '@/components/molecules/FormSelect';
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useTimetable, useDeleteTimetable, useActivateTimetable, useTimetableView } from '@/hooks/useTimetable';
import { useAllClassrooms } from '@/hooks/useClassrooms';
import { usePermission } from '@/hooks/usePermission';
import { PERMISSIONS } from '@/lib/permissions';
import type { DayOfWeek, TimetableGridSlot } from '@/lib/api/timetable';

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

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatTime(t: string) {
  if (!t) return '—';
  const [h, m] = t.split(':');
  const hour = parseInt(h, 10);
  const ampm = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}:${m} ${ampm}`;
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="text-sm text-foreground">
        {value ?? <span className="text-muted-foreground">—</span>}
      </dd>
    </div>
  );
}

// ─── Grid Cell ────────────────────────────────────────────────────────────────

function GridCell({ slot }: { slot: TimetableGridSlot }) {
  if (slot.is_break) {
    return (
      <td className="border border-border bg-gray-50 px-2 py-2 text-center text-xs text-muted-foreground">
        {slot.label ?? 'Break'}
      </td>
    );
  }

  if (!slot.entry) {
    return (
      <td className="border border-border px-2 py-2 text-center text-xs text-muted-foreground/40">
        —
      </td>
    );
  }

  const subjectName = slot.entry.subject?.subject_catalog?.name ?? '—';
  const teacherName = slot.entry.teacher
    ? `${slot.entry.teacher.first_name} ${slot.entry.teacher.last_name}`
    : '—';

  return (
    <td className="border border-border bg-white px-2 py-2">
      <div className="text-xs font-medium text-foreground">{subjectName}</div>
      <div className="text-xs text-muted-foreground">{teacherName}</div>
    </td>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function TimetableDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { can } = usePermission();

  const timetableId = Number(params.id);

  const [selectedClassroomId, setSelectedClassroomId] = useState('');
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showActivateDialog, setShowActivateDialog] = useState(false);

  const { data: timetable, isLoading } = useTimetable(timetableId);
  const { data: classroomsData } = useAllClassrooms();
  const { data: viewData, isLoading: viewLoading } = useTimetableView(
    timetableId,
    selectedClassroomId ? { classroom_id: Number(selectedClassroomId) } : {},
  );

  const deleteTimetable = useDeleteTimetable();
  const activateTimetable = useActivateTimetable();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const classrooms = (classroomsData as any)?.data ?? (Array.isArray(classroomsData) ? classroomsData : []);
  const classroomOptions = classrooms.map((c: { id: number; name: string; section: string }) => ({
    value: String(c.id),
    label: `${c.name} ${c.section}`,
  }));

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-8 w-72" />
        </div>
        <Skeleton className="h-48 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  }

  if (!timetable) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <CalendarDays className="mb-4 size-12 text-muted-foreground/40" />
        <h2 className="text-lg font-semibold">Timetable not found</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          This timetable may have been deleted or does not exist.
        </p>
        <Button className="mt-4" variant="outline" onClick={() => router.push('/timetable')}>
          Back to Timetables
        </Button>
      </div>
    );
  }

  const sortedPeriods = [...(timetable.periods ?? [])].sort(
    (a, b) => a.period_number - b.period_number,
  );

  const workingDays = timetable.working_days ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title={timetable.name}
        description={`${timetable.academic_year} · ${workingDays.length} working days`}
        breadcrumbs={[
          { label: 'Timetable', href: '/timetable' },
          { label: timetable.name },
        ]}
      />

      {/* ── Timetable Info Card ── */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Timetable Details</CardTitle>
            <div className="flex items-center gap-2">
              {can(PERMISSIONS.TIMETABLE_UPDATE) && !timetable.is_active && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowActivateDialog(true)}
                >
                  <Zap className="mr-1.5 size-3.5" />
                  Activate
                </Button>
              )}
              {can(PERMISSIONS.TIMETABLE_UPDATE) && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => router.push(`/timetable/${timetableId}/schedule`)}
                >
                  <LayoutGrid className="mr-1.5 size-3.5" />
                  Set Schedule
                </Button>
              )}
              {can(PERMISSIONS.TIMETABLE_DELETE) && (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setShowDeleteDialog(true)}
                >
                  <Trash2 className="mr-1.5 size-3.5" />
                  Delete
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-6 sm:grid-cols-3">
            <InfoRow label="Name" value={timetable.name} />
            <InfoRow
              label="Academic Year"
              value={
                <Badge variant="outline" className="font-mono text-xs">
                  {timetable.academic_year}
                </Badge>
              }
            />
            <InfoRow
              label="Status"
              value={
                timetable.is_active ? (
                  <span className="inline-flex items-center rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
                    Active
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-500">
                    Inactive
                  </span>
                )
              }
            />
            <InfoRow
              label="Working Days"
              value={
                <div className="flex flex-wrap gap-1">
                  {workingDays.map((day) => (
                    <span
                      key={day}
                      className="inline-flex items-center rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700"
                    >
                      {DAY_LABELS[day]}
                    </span>
                  ))}
                </div>
              }
            />
            <InfoRow
              label="Created By"
              value={
                timetable.creator
                  ? `${timetable.creator.first_name} ${timetable.creator.last_name}`
                  : '—'
              }
            />
            <InfoRow
              label="Created On"
              value={new Date(timetable.created_at).toLocaleDateString('en-IN', {
                day: '2-digit',
                month: 'long',
                year: 'numeric',
              })}
            />
          </dl>
        </CardContent>
      </Card>

      {/* ── Periods Card ── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Periods ({sortedPeriods.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {sortedPeriods.length === 0 ? (
            <p className="px-6 py-6 text-sm text-muted-foreground">No periods defined.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">#</th>
                    <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Start</th>
                    <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">End</th>
                    <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Label</th>
                    <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Type</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedPeriods.map((period) => (
                    <tr key={period.id} className="border-b transition-colors hover:bg-muted/30">
                      <td className="px-4 py-3 font-medium">{period.period_number}</td>
                      <td className="px-4 py-3 font-mono text-xs">{formatTime(period.start_time)}</td>
                      <td className="px-4 py-3 font-mono text-xs">{formatTime(period.end_time)}</td>
                      <td className="px-4 py-3 text-muted-foreground">{period.label ?? '—'}</td>
                      <td className="px-4 py-3">
                        {period.is_break ? (
                          <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">
                            Break
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700">
                            Class
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Schedule View Card ── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Schedule View</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="max-w-xs">
            <FormSelect
              label="Select Classroom"
              name="view_classroom_id"
              value={selectedClassroomId}
              onChange={setSelectedClassroomId}
              options={classroomOptions}
              placeholder="Choose classroom..."
            />
          </div>

          {selectedClassroomId && (
            viewLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
              </div>
            ) : viewData ? (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="bg-muted/50">
                      <th className="border border-border px-3 py-2 text-left text-xs font-medium text-muted-foreground">
                        Period
                      </th>
                      <th className="border border-border px-3 py-2 text-left text-xs font-medium text-muted-foreground">
                        Time
                      </th>
                      {workingDays.map((day) => (
                        <th
                          key={day}
                          className="border border-border px-3 py-2 text-center text-xs font-medium text-muted-foreground"
                        >
                          {DAY_LABELS[day]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {sortedPeriods.map((period) => {
                      if (period.is_break) {
                        return (
                          <tr key={period.id} className="bg-gray-50">
                            <td className="border border-border px-3 py-2 text-xs font-medium text-muted-foreground">
                              —
                            </td>
                            <td className="border border-border px-3 py-2 font-mono text-xs text-muted-foreground">
                              {formatTime(period.start_time)} – {formatTime(period.end_time)}
                            </td>
                            <td
                              colSpan={workingDays.length}
                              className="border border-border px-3 py-2 text-center text-xs text-muted-foreground"
                            >
                              {period.label ?? 'Break'}
                            </td>
                          </tr>
                        );
                      }

                      return (
                        <tr key={period.id} className="hover:bg-muted/20">
                          <td className="border border-border px-3 py-2 text-xs font-medium">
                            {period.period_number}
                          </td>
                          <td className="border border-border px-3 py-2 font-mono text-xs text-muted-foreground">
                            {formatTime(period.start_time)} – {formatTime(period.end_time)}
                          </td>
                          {workingDays.map((day) => {
                            const daySlots = viewData.grid[day] ?? [];
                            const slot = daySlots.find(
                              (s) => s.period_number === period.period_number,
                            );
                            if (!slot) {
                              return (
                                <td
                                  key={day}
                                  className="border border-border px-2 py-2 text-center text-xs text-muted-foreground/40"
                                >
                                  —
                                </td>
                              );
                            }
                            return <GridCell key={day} slot={slot} />;
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No schedule data available.</p>
            )
          )}

          {!selectedClassroomId && (
            <p className="text-sm text-muted-foreground">
              Select a classroom above to view its schedule.
            </p>
          )}
        </CardContent>
      </Card>

      {/* ── Activate Confirmation ── */}
      <ConfirmDialog
        open={showActivateDialog}
        onOpenChange={setShowActivateDialog}
        title="Activate Timetable"
        description={`Activate "${timetable.name}"? All other timetables will be deactivated.`}
        confirmLabel="Activate"
        isLoading={activateTimetable.isPending}
        onConfirm={() => {
          activateTimetable.mutate(timetableId, {
            onSuccess: () => setShowActivateDialog(false),
          });
        }}
      />

      {/* ── Delete Confirmation ── */}
      <ConfirmDialog
        open={showDeleteDialog}
        onOpenChange={setShowDeleteDialog}
        title="Delete Timetable"
        description={`Are you sure you want to delete "${timetable.name}"? This action cannot be undone.`}
        confirmLabel="Delete Timetable"
        variant="destructive"
        isLoading={deleteTimetable.isPending}
        onConfirm={() => {
          deleteTimetable.mutate(timetableId, {
            onSuccess: () => router.push('/timetable'),
          });
        }}
      />
    </div>
  );
}
