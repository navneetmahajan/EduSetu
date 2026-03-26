'use client';

import { useState, useMemo } from 'react';
import { Plus, Eye, Trash2, Users, ChevronUp } from 'lucide-react';
import type { ColumnDef } from '@tanstack/react-table';

import { DataTable } from '@/components/organisms/DataTable';
import type { FilterConfig } from '@/components/molecules/DataTableFilters';
import { PageHeader } from '@/components/molecules/PageHeader';
import { FormSelect } from '@/components/molecules/FormSelect';
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useFeeAssignments, useBulkAssignFee, useDeleteFeeAssignment } from '@/hooks/useFeeAssignments';
import { useAllFeeTemplates } from '@/hooks/useFeeTemplates';
import { useAllClassrooms } from '@/hooks/useClassrooms';
import { useStudents } from '@/hooks/useStudents';
import { usePermission } from '@/hooks/usePermission';
import { PERMISSIONS } from '@/lib/permissions';
import type { FeeAssignment } from '@/lib/api/feeAssignments';
import type { Student } from '@/types/models';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function calcTotalFee(template: FeeAssignment['template']): string {
  if (!template?.components?.length) return '—';
  const total = template.components.reduce((sum, c) => sum + (c.amount ?? 0), 0);
  return `₹${total.toLocaleString('en-IN')}`;
}

// ─── Student Checkbox Row ─────────────────────────────────────────────────────

interface StudentCheckboxRowProps {
  student: Student;
  checked: boolean;
  onChange: (id: number, checked: boolean) => void;
}

function StudentCheckboxRow({ student, checked, onChange }: StudentCheckboxRowProps) {
  return (
    <tr className="border-b transition-colors hover:bg-muted/20">
      <td className="w-10 px-4 py-2.5 text-center">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(student.id, e.target.checked)}
          className="h-4 w-4 rounded border-input accent-primary"
        />
      </td>
      <td className="px-4 py-2.5">
        <span className="font-medium text-sm">
          {student.first_name} {student.last_name}
        </span>
        {student.admission_number && (
          <span className="ml-2 font-mono text-xs text-muted-foreground">
            #{student.admission_number}
          </span>
        )}
      </td>
    </tr>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function FeeAssignmentsPage() {
  const { can } = usePermission();

  // Table state
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [search, setSearch] = useState('');
  const [filterValues, setFilterValues] = useState<Record<string, string>>({
    template_id: '',
    classroom_id: '',
  });

  // Delete dialog state
  const [deleteTarget, setDeleteTarget] = useState<FeeAssignment | null>(null);

  // Bulk assign panel state
  const [showBulkPanel, setShowBulkPanel] = useState(false);
  const [bulkTemplateId, setBulkTemplateId] = useState('');
  const [bulkClassroomId, setBulkClassroomId] = useState('');
  const [selectedStudentIds, setSelectedStudentIds] = useState<Set<number>>(new Set());

  // Data
  const listParams = {
    page,
    limit,
    ...(filterValues.template_id ? { template_id: Number(filterValues.template_id) } : {}),
    ...(filterValues.classroom_id ? { classroom_id: Number(filterValues.classroom_id) } : {}),
  };

  const { data, isLoading } = useFeeAssignments(listParams);
  const { data: templatesData } = useAllFeeTemplates();
  const { data: classroomsData } = useAllClassrooms();
  const { data: studentsData, isLoading: studentsLoading } = useStudents(
    bulkClassroomId ? { classroom_id: Number(bulkClassroomId), limit: 200 } : {},
  );
  const deleteAssignment = useDeleteFeeAssignment();
  const bulkAssign = useBulkAssignFee();

  // Derived data
  const assignments: FeeAssignment[] = data?.data ?? [];
  const totalCount = data?.meta?.totalCount ?? 0;

  const templateOptions = (templatesData?.data ?? []).map((t) => ({
    value: String(t.id),
    label: `${t.name} (${t.academic_year})`,
  }));

  const classroomOptions = (classroomsData?.data ?? []).map((c) => ({
    value: String(c.id),
    label: `${c.name} ${c.section}`,
  }));

  const students: Student[] = studentsData?.data ?? [];

  const allSelected = students.length > 0 && students.every((s) => selectedStudentIds.has(s.id));

  // Filter config for DataTable
  const filters: FilterConfig[] = [
    { key: 'template_id', label: 'All Templates', options: templateOptions },
    { key: 'classroom_id', label: 'All Classrooms', options: classroomOptions },
  ];

  function handleFilterChange(key: string, value: string) {
    setFilterValues((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  }

  // Student selection handlers
  function toggleStudent(id: number, checked: boolean) {
    setSelectedStudentIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function toggleSelectAll(checked: boolean) {
    if (checked) {
      setSelectedStudentIds(new Set(students.map((s) => s.id)));
    } else {
      setSelectedStudentIds(new Set());
    }
  }

  // Reset student selection when classroom changes
  function handleBulkClassroomChange(val: string) {
    setBulkClassroomId(val);
    setSelectedStudentIds(new Set());
  }

  function handleBulkAssign() {
    if (!bulkTemplateId || selectedStudentIds.size === 0) return;

    bulkAssign.mutate(
      {
        template_id: Number(bulkTemplateId),
        student_ids: Array.from(selectedStudentIds),
      },
      {
        onSuccess: () => {
          setShowBulkPanel(false);
          setBulkTemplateId('');
          setBulkClassroomId('');
          setSelectedStudentIds(new Set());
        },
      },
    );
  }

  const columns = useMemo<ColumnDef<FeeAssignment, unknown>[]>(
    () => [
      {
        id: 'student',
        header: 'Student',
        cell: ({ row }) => {
          const s = row.original.student;
          if (!s) return <span className="text-muted-foreground">—</span>;
          return (
            <span className="font-medium">
              {s.first_name} {s.last_name}
            </span>
          );
        },
      },
      {
        id: 'template',
        header: 'Template',
        cell: ({ row }) => {
          const t = row.original.template;
          return t ? (
            <span className="font-medium">{t.name}</span>
          ) : (
            <span className="text-muted-foreground">—</span>
          );
        },
      },
      {
        id: 'academic_year',
        header: 'Academic Year',
        cell: ({ row }) => {
          const year = row.original.template?.academic_year;
          return year ? (
            <span className="inline-flex items-center rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700">
              {year}
            </span>
          ) : (
            <span className="text-muted-foreground">—</span>
          );
        },
      },
      {
        id: 'total_fee',
        header: 'Total Fee',
        cell: ({ row }) => (
          <span className="tabular-nums font-medium">{calcTotalFee(row.original.template)}</span>
        ),
      },
      {
        id: 'payments',
        header: 'Payments',
        cell: ({ row }) => {
          const count = row.original.payments?.length ?? 0;
          return (
            <span className="inline-flex items-center rounded-full bg-purple-100 px-2 py-0.5 text-xs font-medium text-purple-700">
              {count} {count === 1 ? 'payment' : 'payments'}
            </span>
          );
        },
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => {
          const assignment = row.original;
          return (
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => window.location.href = `/fees/payments?assignment_id=${assignment.id}`}
                title="View Payments"
              >
                <Eye className="size-4" />
              </Button>
              {can(PERMISSIONS.FEE_ASSIGNMENT_DELETE) && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="text-destructive hover:text-destructive"
                  onClick={() => setDeleteTarget(assignment)}
                  title="Delete"
                >
                  <Trash2 className="size-4" />
                </Button>
              )}
            </div>
          );
        },
      },
    ],
    [can],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fee Assignments"
        breadcrumbs={[{ label: 'Fee Assignments' }]}
        action={
          can(PERMISSIONS.FEE_ASSIGNMENT_CREATE)
            ? {
                label: showBulkPanel ? 'Hide Panel' : 'Assign Fees',
                onClick: () => setShowBulkPanel((v) => !v),
                icon: showBulkPanel
                  ? <ChevronUp className="mr-1.5 size-4" />
                  : <Plus className="mr-1.5 size-4" />,
              }
            : undefined
        }
      />

      <DataTable
        columns={columns}
        data={assignments}
        totalCount={totalCount}
        page={page}
        limit={limit}
        onPageChange={setPage}
        onLimitChange={(l) => { setLimit(l); setPage(1); }}
        searchValue={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        searchPlaceholder="Search assignments..."
        filters={filters}
        filterValues={filterValues}
        onFilterChange={handleFilterChange}
        isLoading={isLoading}
        emptyMessage="No fee assignments found. Use 'Assign Fees' to assign a template to students."
      />

      {/* Bulk Assign Panel */}
      {showBulkPanel && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Bulk Assign Fee Template</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Step 1: Template + Classroom */}
            <div className="flex flex-wrap items-end gap-4">
              <div className="min-w-[220px]">
                <FormSelect
                  label="Step 1 — Select Template"
                  name="bulk_template_id"
                  value={bulkTemplateId}
                  onChange={setBulkTemplateId}
                  options={templateOptions}
                  placeholder="Select template..."
                  required
                />
              </div>
              <div className="min-w-[220px]">
                <FormSelect
                  label="Step 2 — Select Classroom"
                  name="bulk_classroom_id"
                  value={bulkClassroomId}
                  onChange={handleBulkClassroomChange}
                  options={classroomOptions}
                  placeholder="Select classroom..."
                  disabled={!bulkTemplateId}
                  required
                />
              </div>
            </div>

            {/* Step 3: Student list with checkboxes */}
            {bulkClassroomId && (
              <div className="space-y-3">
                <p className="text-sm font-medium text-muted-foreground">
                  Step 3 — Select Students
                </p>

                {studentsLoading ? (
                  <div className="overflow-x-auto rounded-lg border border-border">
                    <table className="w-full text-sm">
                      <tbody>
                        {Array.from({ length: 6 }).map((_, i) => (
                          <tr key={i} className="border-b">
                            <td className="w-10 px-4 py-3">
                              <Skeleton className="h-4 w-4" />
                            </td>
                            <td className="px-4 py-3">
                              <Skeleton className="h-4 w-48" />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : students.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border py-8 text-center text-sm text-muted-foreground">
                    <Users className="mx-auto mb-2 size-6 opacity-40" />
                    No students found in this classroom.
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-lg border border-border">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b bg-muted/50">
                          <th className="w-10 px-4 py-2.5 text-center">
                            <input
                              type="checkbox"
                              checked={allSelected}
                              onChange={(e) => toggleSelectAll(e.target.checked)}
                              className="h-4 w-4 rounded border-input accent-primary"
                              title="Select all"
                            />
                          </th>
                          <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">
                            Student ({selectedStudentIds.size} selected)
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {students.map((student) => (
                          <StudentCheckboxRow
                            key={student.id}
                            student={student}
                            checked={selectedStudentIds.has(student.id)}
                            onChange={toggleStudent}
                          />
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Submit */}
                {students.length > 0 && (
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-muted-foreground">
                      Only students who don&apos;t already have this template assigned will be affected.
                    </p>
                    <Button
                      onClick={handleBulkAssign}
                      disabled={
                        bulkAssign.isPending ||
                        selectedStudentIds.size === 0 ||
                        !bulkTemplateId
                      }
                    >
                      {bulkAssign.isPending
                        ? 'Assigning...'
                        : `Assign to ${selectedStudentIds.size} Student${selectedStudentIds.size !== 1 ? 's' : ''}`}
                    </Button>
                  </div>
                )}
              </div>
            )}

            {/* Prompt when template not selected */}
            {!bulkTemplateId && (
              <p className="text-sm text-muted-foreground">
                Select a template above to continue.
              </p>
            )}

            {/* Prompt when template selected but classroom not */}
            {bulkTemplateId && !bulkClassroomId && (
              <p className="text-sm text-muted-foreground">
                Select a classroom to see the student list.
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}
        title="Delete Fee Assignment"
        description={
          deleteTarget?.student
            ? `Are you sure you want to delete the fee assignment for ${deleteTarget.student.first_name} ${deleteTarget.student.last_name}? This action cannot be undone.`
            : 'Are you sure you want to delete this fee assignment? This action cannot be undone.'
        }
        confirmLabel="Delete Assignment"
        variant="destructive"
        isLoading={deleteAssignment.isPending}
        onConfirm={() => {
          if (!deleteTarget) return;
          deleteAssignment.mutate(deleteTarget.id, {
            onSuccess: () => setDeleteTarget(null),
          });
        }}
      />
    </div>
  );
}
