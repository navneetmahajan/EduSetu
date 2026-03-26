'use client';

import { useState, useEffect } from 'react';
import { Bus, Save, Check, X } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';

import { PageHeader } from '@/components/molecules/PageHeader';
import { FormSelect } from '@/components/molecules/FormSelect';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useBusAttendanceList, useBulkBusAttendance } from '@/hooks/useBusAttendance';
import { usePermission } from '@/hooks/usePermission';
import { PERMISSIONS } from '@/lib/permissions';
import { get } from '@/lib/api/client';
import type { Route } from '@/types/models';
import type { BusAttendanceRecord } from '@/lib/api/busAttendance';

function useRoutes() {
  return useQuery({
    queryKey: ['routes', 'list'],
    queryFn: () => get<Route[]>('/route/'),
    staleTime: 300_000,
  });
}

export default function BusAttendancePage() {
  const { can } = usePermission();
  const canMark = can(PERMISSIONS.BUS_ATTENDANCE_CREATE);

  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [routeId, setRouteId] = useState('');
  const [entries, setEntries] = useState<Record<number, boolean>>({});

  const { data: routes } = useRoutes();
  const routeList: Route[] = Array.isArray(routes) ? routes : [];

  const routeOptions = routeList.map((r) => ({
    value: String(r.id),
    label: `${r.starting_point} → ${r.ending_point}`,
  }));

  const selectedRoute = routeList.find((r) => String(r.id) === routeId);

  // Fetch existing records for this route + date
  const { data: existingData, isLoading } = useBusAttendanceList(
    routeId ? { date, route_id: Number(routeId), limit: 200 } : {},
  );

  const existingRecords: BusAttendanceRecord[] = (() => {
    if (!existingData) return [];
    if (Array.isArray(existingData)) return existingData;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (existingData as any)?.data ?? [];
  })();

  const bulkMark = useBulkBusAttendance();

  // Initialize entries from existing records
  useEffect(() => {
    if (!routeId) { setEntries({}); return; }
    const initial: Record<number, boolean> = {};
    existingRecords.forEach((r) => { initial[r.student_id] = r.boarded; });
    setEntries(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [existingData, routeId, date]);

  function toggleBoarded(studentId: number) {
    setEntries((prev) => ({ ...prev, [studentId]: !prev[studentId] }));
  }

  function markAllBoarded() {
    setEntries((prev) => {
      const updated = { ...prev };
      Object.keys(updated).forEach((k) => { updated[Number(k)] = true; });
      return updated;
    });
  }

  function handleSave() {
    if (!routeId || Object.keys(entries).length === 0) return;
    bulkMark.mutate({
      date,
      route_id: Number(routeId),
      entries: Object.entries(entries).map(([studentId, boarded]) => ({
        student_id: Number(studentId),
        boarded,
      })),
    });
  }

  const hasEntries = Object.keys(entries).length > 0;
  const boardedCount = Object.values(entries).filter(Boolean).length;
  const totalStudents = Object.keys(entries).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bus Attendance"
        description="Mark student boarding attendance by route"
        breadcrumbs={[{ label: 'Bus Attendance' }]}
      />

      {/* Controls */}
      <Card>
        <CardContent className="pt-5">
          <div className="flex flex-wrap items-end gap-4">
            <div className="space-y-1.5 min-w-[160px]">
              <label htmlFor="bus-att-date" className="text-sm font-medium leading-none">Date</label>
              <input
                id="bus-att-date"
                type="date"
                value={date}
                onChange={(e) => { setDate(e.target.value); setRouteId(''); }}
                className="flex h-8 rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
              />
            </div>
            <div className="min-w-[250px]">
              <FormSelect
                label="Route"
                name="route"
                value={routeId}
                onChange={setRouteId}
                options={routeOptions}
                placeholder="Select route..."
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {!canMark && (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground text-sm">
            You do not have permission to mark bus attendance.
          </CardContent>
        </Card>
      )}

      {/* Attendance grid */}
      {canMark && routeId && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Bus className="size-4" />
                {selectedRoute
                  ? `${selectedRoute.starting_point} → ${selectedRoute.ending_point}`
                  : 'Route'}{' '}
                — {date}
              </CardTitle>
              {hasEntries && (
                <div className="flex items-center gap-3">
                  <Badge variant="outline" className="text-xs">
                    {boardedCount}/{totalStudents} boarded
                  </Badge>
                  <Button variant="outline" size="sm" className="text-green-700 border-green-300 hover:bg-green-50" onClick={markAllBoarded}>
                    <Check className="mr-1.5 size-3.5" /> All Boarded
                  </Button>
                </div>
              )}
            </div>
          </CardHeader>

          <CardContent className="pt-0">
            {isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : existingRecords.length === 0 ? (
              <div className="py-12 text-center text-sm text-muted-foreground">
                <Bus className="mx-auto mb-3 size-8 text-muted-foreground/50" />
                <p>No attendance records for this route today.</p>
                <p className="mt-1 text-xs">
                  Students must be assigned to buses on this route first.
                </p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto rounded-lg border border-border">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/50">
                        <th className="px-4 py-2.5 text-center font-medium text-muted-foreground w-10">#</th>
                        <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Student</th>
                        <th className="px-4 py-2.5 text-center font-medium text-muted-foreground">Boarded</th>
                        <th className="px-4 py-2.5 text-center font-medium text-muted-foreground">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {existingRecords.map((record, i) => {
                        const boarded = entries[record.student_id] ?? record.boarded;
                        return (
                          <tr key={record.student_id} className="border-b transition-colors hover:bg-muted/20">
                            <td className="px-4 py-2.5 text-center text-muted-foreground">{i + 1}</td>
                            <td className="px-4 py-2.5 font-medium">
                              {record.student
                                ? `${record.student.first_name} ${record.student.last_name}`
                                : `Student #${record.student_id}`}
                            </td>
                            <td className="px-4 py-2.5 text-center">
                              {boarded ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-700">
                                  <Check className="size-3" /> Boarded
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-medium text-red-700">
                                  <X className="size-3" /> Not Boarded
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-2.5 text-center">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => toggleBoarded(record.student_id)}
                                className={boarded ? 'text-red-600 border-red-200 hover:bg-red-50' : 'text-green-600 border-green-200 hover:bg-green-50'}
                              >
                                {boarded ? 'Mark Absent' : 'Mark Boarded'}
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="mt-4 flex justify-end">
                  <Button onClick={handleSave} disabled={bulkMark.isPending || !hasEntries}>
                    <Save className="mr-1.5 size-4" />
                    {bulkMark.isPending ? 'Saving...' : 'Save Bus Attendance'}
                  </Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {canMark && !routeId && (
        <div className="rounded-lg border border-dashed border-border py-16 text-center text-sm text-muted-foreground">
          Select a date and route above to view or mark bus attendance.
        </div>
      )}
    </div>
  );
}
