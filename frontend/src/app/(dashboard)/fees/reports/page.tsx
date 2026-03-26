'use client';

import { useState } from 'react';

import { PageHeader } from '@/components/molecules/PageHeader';
import { FormSelect } from '@/components/molecules/FormSelect';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { usePermission } from '@/hooks/usePermission';
import { useFeeSummaryReport, useClassroomFeeReport, useStudentFeeReport } from '@/hooks/useFeeReports';
import { useAllClassrooms } from '@/hooks/useClassrooms';
import { useStudents } from '@/hooks/useStudents';
import { PERMISSIONS } from '@/lib/permissions';
import type { InstallmentStatus } from '@/lib/api/feeReports';
import type { PaymentMode } from '@/lib/api/feePayments';

// ─── Constants ────────────────────────────────────────────────────────────────

type ActiveTab = 'summary' | 'classroom' | 'student';

const STATUS_COLORS: Record<InstallmentStatus, string> = {
  PAID: 'bg-green-100 text-green-700',
  PARTIAL: 'bg-yellow-100 text-yellow-700',
  OVERDUE: 'bg-red-100 text-red-700',
  PENDING: 'bg-gray-100 text-gray-500',
};

const PAYMENT_MODE_LABELS: Record<PaymentMode, string> = {
  CASH: 'Cash',
  UPI: 'UPI',
  BANK_TRANSFER: 'Bank Transfer',
  CHEQUE: 'Cheque',
  OTHER: 'Other',
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatCurrency(value: number) {
  return `₹${value.toLocaleString('en-IN')}`;
}

// ─── Shared UI ────────────────────────────────────────────────────────────────

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardContent className="pt-5">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="text-2xl font-bold">{value}</p>
      </CardContent>
    </Card>
  );
}

function StatCardSkeleton() {
  return (
    <Card>
      <CardContent className="pt-5 space-y-2">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-8 w-36" />
      </CardContent>
    </Card>
  );
}

function SectionSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <StatCardSkeleton key={i} />
      ))}
    </div>
  );
}

// ─── Tab 1: School Summary ─────────────────────────────────────────────────────

function SummaryTab() {
  const { data, isLoading, isError } = useFeeSummaryReport();

  if (isLoading) return <SectionSkeleton />;

  if (isError || !data) {
    return (
      <p className="text-sm text-muted-foreground">
        Failed to load summary report. Please try again.
      </p>
    );
  }

  const breakdown = data.payment_mode_breakdown ?? {};

  return (
    <div className="space-y-6">
      {/* Primary stat cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Fee" value={formatCurrency(data.total_fee)} />
        <StatCard label="Total Collected" value={formatCurrency(data.total_collected)} />
        <StatCard label="Total Pending" value={formatCurrency(data.total_pending)} />
        <StatCard label="Collection Rate" value={`${data.collection_rate.toFixed(1)}%`} />
      </div>

      {/* Secondary info */}
      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard label="Overdue Amount" value={formatCurrency(data.overdue_amount)} />
        <StatCard label="Total Assignments" value={String(data.total_assignments)} />
      </div>

      {/* Payment mode breakdown */}
      {Object.keys(breakdown).length > 0 && (
        <Card>
          <CardContent className="pt-5">
            <p className="mb-3 text-sm font-medium text-muted-foreground">
              Payment Mode Breakdown
            </p>
            <div className="flex flex-wrap gap-2">
              {(Object.entries(breakdown) as [PaymentMode, number][]).map(([mode, count]) => (
                <span
                  key={mode}
                  className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium"
                >
                  <span className="font-semibold">
                    {PAYMENT_MODE_LABELS[mode] ?? mode}
                  </span>
                  <span className="text-muted-foreground">({count})</span>
                </span>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ─── Tab 2: Classroom Report ───────────────────────────────────────────────────

function ClassroomTab() {
  const [classroomId, setClassroomId] = useState('');

  const { data: classroomsData } = useAllClassrooms();
  const classroomOptions = (classroomsData?.data ?? []).map((c) => ({
    value: String(c.id),
    label: `${c.name} ${c.section}`,
  }));

  const { data, isLoading, isError } = useClassroomFeeReport(Number(classroomId));

  return (
    <div className="space-y-6">
      <div className="max-w-xs">
        <FormSelect
          label="Select Classroom"
          name="classroom_id"
          value={classroomId}
          onChange={setClassroomId}
          options={classroomOptions}
          placeholder="Choose a classroom..."
        />
      </div>

      {!classroomId && (
        <p className="text-sm text-muted-foreground">
          Select a classroom to view its fee report.
        </p>
      )}

      {classroomId && isLoading && <SectionSkeleton />}

      {classroomId && isError && (
        <p className="text-sm text-muted-foreground">
          Failed to load classroom report. Please try again.
        </p>
      )}

      {classroomId && data && (
        <div className="space-y-4">
          {/* Classroom heading */}
          <div>
            <h3 className="text-base font-semibold">
              {data.classroom.name} — {data.classroom.section}
            </h3>
          </div>

          {/* Stat cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Card>
              <CardContent className="pt-5">
                <p className="text-sm text-muted-foreground">Total Students</p>
                <p className="text-2xl font-bold">{data.total_students}</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-5">
                <p className="text-sm text-muted-foreground">Assigned Students</p>
                <p className="text-2xl font-bold">{data.assigned_students}</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-5">
                <p className="text-sm text-muted-foreground">Total Fee</p>
                <p className="text-2xl font-bold">{formatCurrency(data.total_fee)}</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-5">
                <p className="text-sm text-muted-foreground">Total Collected</p>
                <p className="text-2xl font-bold text-green-600">
                  {formatCurrency(data.total_collected)}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-5">
                <p className="text-sm text-muted-foreground">Total Pending</p>
                <p className="text-2xl font-bold text-red-600">
                  {formatCurrency(data.total_pending)}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-5">
                <p className="text-sm text-muted-foreground">Overdue Count</p>
                <p className="text-2xl font-bold text-orange-600">{data.overdue_count}</p>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Tab 3: Student Report ─────────────────────────────────────────────────────

function StudentTab() {
  const [classroomId, setClassroomId] = useState('');
  const [studentId, setStudentId] = useState('');

  const { data: classroomsData } = useAllClassrooms();
  const classroomOptions = (classroomsData?.data ?? []).map((c) => ({
    value: String(c.id),
    label: `${c.name} ${c.section}`,
  }));

  const { data: studentsData } = useStudents(
    classroomId ? { classroom_id: Number(classroomId) } : {},
  );
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const studentsRaw = studentsData as any;
  const studentsList = Array.isArray(studentsData)
    ? studentsData
    : (studentsRaw?.data ?? []);
  const studentOptions = studentsList.map(
    (s: { id: number; first_name: string; last_name: string; admission_number: string }) => ({
      value: String(s.id),
      label: `${s.first_name} ${s.last_name} (${s.admission_number})`,
    }),
  );

  const { data, isLoading, isError } = useStudentFeeReport(Number(studentId));

  function handleClassroomChange(val: string) {
    setClassroomId(val);
    setStudentId('');
  }

  return (
    <div className="space-y-6">
      {/* Cascading selects */}
      <div className="flex flex-wrap gap-4">
        <div className="w-56">
          <FormSelect
            label="Select Classroom"
            name="student_classroom_id"
            value={classroomId}
            onChange={handleClassroomChange}
            options={classroomOptions}
            placeholder="Choose a classroom..."
          />
        </div>

        <div className="w-72">
          <FormSelect
            label="Select Student"
            name="student_id"
            value={studentId}
            onChange={setStudentId}
            options={studentOptions}
            placeholder="Choose a student..."
            disabled={!classroomId}
          />
        </div>
      </div>

      {!studentId && (
        <p className="text-sm text-muted-foreground">
          {classroomId
            ? 'Select a student to view their fee report.'
            : 'Select a classroom first, then choose a student.'}
        </p>
      )}

      {studentId && isLoading && (
        <div className="space-y-4">
          <SectionSkeleton />
          <Skeleton className="h-40 w-full" />
        </div>
      )}

      {studentId && isError && (
        <p className="text-sm text-muted-foreground">
          Failed to load student report. Please try again.
        </p>
      )}

      {studentId && data && (
        <div className="space-y-6">
          {/* Student & template info */}
          <div className="grid gap-4 sm:grid-cols-2">
            <Card>
              <CardContent className="pt-5 space-y-1">
                <p className="text-sm font-medium text-muted-foreground">Student</p>
                <p className="text-base font-semibold">
                  {data.student.first_name} {data.student.last_name}
                </p>
                <p className="text-xs text-muted-foreground">
                  Admission No: {data.student.admission_number}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-5 space-y-1">
                <p className="text-sm font-medium text-muted-foreground">Fee Template</p>
                <p className="text-base font-semibold">{data.template.name}</p>
                <p className="text-xs text-muted-foreground">
                  Academic Year: {data.template.academic_year}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Installments table */}
          <Card>
            <CardContent className="pt-5">
              <p className="mb-3 text-sm font-medium text-muted-foreground">Installments</p>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs font-medium text-muted-foreground">
                      <th className="pb-2 pr-4">Label</th>
                      <th className="pb-2 pr-4">Due Date</th>
                      <th className="pb-2 pr-4 text-right">Amount</th>
                      <th className="pb-2 pr-4 text-right">Paid</th>
                      <th className="pb-2">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.installments.map((inst) => (
                      <tr key={inst.id} className="border-b last:border-0">
                        <td className="py-2.5 pr-4 font-medium">{inst.label}</td>
                        <td className="py-2.5 pr-4 text-muted-foreground">
                          {new Date(inst.due_date).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </td>
                        <td className="py-2.5 pr-4 text-right tabular-nums">
                          {formatCurrency(inst.amount)}
                        </td>
                        <td className="py-2.5 pr-4 text-right tabular-nums">
                          {formatCurrency(inst.paid)}
                        </td>
                        <td className="py-2.5">
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_COLORS[inst.status]}`}
                          >
                            {inst.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {/* Summary */}
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Total Fee" value={formatCurrency(data.total_fee)} />
            <StatCard label="Total Paid" value={formatCurrency(data.total_paid)} />
            <Card>
              <CardContent className="pt-5">
                <p className="text-sm text-muted-foreground">Balance</p>
                <p
                  className={`text-2xl font-bold ${
                    data.balance > 0 ? 'text-red-600' : 'text-green-600'
                  }`}
                >
                  {formatCurrency(data.balance)}
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function FeeReportsPage() {
  const { can } = usePermission();
  const [activeTab, setActiveTab] = useState<ActiveTab>('summary');

  if (!can(PERMISSIONS.FEE_REPORT_READ)) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Fee Reports"
          description="View school-wide, classroom, and student fee reports."
          breadcrumbs={[
            { label: 'Fees', href: '/fees' },
            { label: 'Reports' },
          ]}
        />
        <p className="text-sm text-muted-foreground">
          You do not have permission to view fee reports.
        </p>
      </div>
    );
  }

  const tabs: { key: ActiveTab; label: string }[] = [
    { key: 'summary', label: 'School Summary' },
    { key: 'classroom', label: 'Classroom Report' },
    { key: 'student', label: 'Student Report' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fee Reports"
        description="View school-wide, classroom, and student fee reports."
        breadcrumbs={[
          { label: 'Fees', href: '/fees' },
          { label: 'Reports' },
        ]}
      />

      {/* Tab bar */}
      <div className="flex gap-1 border-b">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px ${
              activeTab === tab.key
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab panels */}
      {activeTab === 'summary' && <SummaryTab />}
      {activeTab === 'classroom' && <ClassroomTab />}
      {activeTab === 'student' && <StudentTab />}
    </div>
  );
}
