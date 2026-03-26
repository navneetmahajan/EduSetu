'use client';

import { useState } from 'react';
import { Users, ArrowRight, CheckCircle2, Plus, ChevronRight } from 'lucide-react';

import { PageHeader } from '@/components/molecules/PageHeader';
import { FormSelect } from '@/components/molecules/FormSelect';
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

import { useAllClassrooms } from '@/hooks/useClassrooms';
import { usePromotionPreview, useCreateNextYearClassrooms, useBulkPromote } from '@/hooks/usePromotions';
import { usePermission } from '@/hooks/usePermission';
import { PERMISSIONS } from '@/lib/permissions';
import type { PromotionStudent } from '@/lib/api/promotions';
import type { Classroom } from '@/types/models';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function studentFullName(s: PromotionStudent): string {
  return [s.first_name, s.middle_name, s.last_name].filter(Boolean).join(' ');
}

function classroomLabel(c: { name: string; section: string; academic_year: string }): string {
  return `${c.name} ${c.section} (${c.academic_year})`;
}

// ─── Student table skeleton ───────────────────────────────────────────────────

function StudentTableSkeleton() {
  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-muted/50">
            <th className="w-10 px-4 py-2.5"><Skeleton className="h-4 w-4" /></th>
            <th className="px-4 py-2.5"><Skeleton className="h-4 w-16" /></th>
            <th className="px-4 py-2.5"><Skeleton className="h-4 w-24" /></th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: 6 }).map((_, i) => (
            <tr key={i} className="border-b">
              <td className="px-4 py-3"><Skeleton className="h-4 w-4" /></td>
              <td className="px-4 py-3"><Skeleton className="h-4 w-20 font-mono" /></td>
              <td className="px-4 py-3"><Skeleton className="h-4 w-36" /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── Create Next Year Form ────────────────────────────────────────────────────

interface CreateNextYearFormProps {
  onSuccess: () => void;
  onCancel: () => void;
}

function CreateNextYearForm({ onSuccess, onCancel }: CreateNextYearFormProps) {
  const [sourceYear, setSourceYear] = useState('');
  const [targetYear, setTargetYear] = useState('');
  const createNextYear = useCreateNextYearClassrooms();

  function handleSubmit() {
    if (!sourceYear.trim() || !targetYear.trim()) return;
    createNextYear.mutate(
      { source_academic_year: sourceYear.trim(), target_academic_year: targetYear.trim() },
      { onSuccess },
    );
  }

  return (
    <div className="mt-4 space-y-4 rounded-lg border border-border bg-muted/30 p-4">
      <p className="text-sm font-semibold">Create Next Year Classrooms</p>
      <p className="text-xs text-muted-foreground">
        Clones all classrooms from the source academic year into the target academic year. Already existing classrooms are skipped.
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="source-year" className="text-sm font-medium">
            Source Academic Year <span className="text-destructive">*</span>
          </label>
          <input
            id="source-year"
            type="text"
            value={sourceYear}
            onChange={(e) => setSourceYear(e.target.value)}
            placeholder="e.g. 2024-25"
            className="flex h-8 w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="target-year" className="text-sm font-medium">
            Target Academic Year <span className="text-destructive">*</span>
          </label>
          <input
            id="target-year"
            type="text"
            value={targetYear}
            onChange={(e) => setTargetYear(e.target.value)}
            placeholder="e.g. 2025-26"
            className="flex h-8 w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
          />
        </div>
      </div>
      <div className="flex items-center justify-end gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={!sourceYear.trim() || !targetYear.trim() || createNextYear.isPending}
          onClick={handleSubmit}
        >
          {createNextYear.isPending ? 'Creating...' : 'Create Classrooms'}
        </Button>
      </div>
    </div>
  );
}

// ─── Result Banner ────────────────────────────────────────────────────────────

interface PromotionResultProps {
  promotedCount: number;
  skippedCount: number;
  skippedIds: number[];
  onReset: () => void;
}

function PromotionResult({ promotedCount, skippedCount, onReset }: PromotionResultProps) {
  return (
    <Card>
      <CardContent className="py-10 text-center">
        <CheckCircle2 className="mx-auto mb-4 size-12 text-green-500" />
        <h2 className="text-xl font-semibold">Promotion Complete</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">{promotedCount}</span> student(s) promoted successfully.
          {skippedCount > 0 && (
            <> <span className="font-semibold text-foreground">{skippedCount}</span> skipped (already in target class).</>
          )}
        </p>
        <Button className="mt-6" onClick={onReset}>
          Promote Another Batch
        </Button>
      </CardContent>
    </Card>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function PromotionsPage() {
  const { can } = usePermission();
  const canPromote = can(PERMISSIONS.PROMOTION_CREATE);

  // Step 1: source classroom
  const [sourceClassroomId, setSourceClassroomId] = useState('');

  // Step 3: target classroom
  const [targetClassroomId, setTargetClassroomId] = useState('');

  // Step 2: selected student ids
  const [selectedStudentIds, setSelectedStudentIds] = useState<Set<number>>(new Set());

  // UI state
  const [showCreateNextYear, setShowCreateNextYear] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [promotionResult, setPromotionResult] = useState<{
    promoted_count: number;
    skipped_count: number;
    skipped_ids: number[];
  } | null>(null);

  // Data
  const { data: classroomsData } = useAllClassrooms();
  const { data: preview, isLoading: previewLoading } = usePromotionPreview(
    sourceClassroomId ? Number(sourceClassroomId) : 0,
  );
  const bulkPromote = useBulkPromote();

  const allClassrooms: Classroom[] = classroomsData?.data ?? [];

  const classroomOptions = allClassrooms.map((c) => ({
    value: String(c.id),
    label: classroomLabel(c),
  }));

  const students = preview?.students ?? [];
  const suggestedTarget = preview?.suggested_target ?? null;

  // If suggested target exists, pre-populate target when preview loads and target not yet set
  const effectiveTargetId =
    targetClassroomId ||
    (suggestedTarget ? String(suggestedTarget.id) : '');

  // Compute target classroom info for display
  const targetClassroomInfo =
    effectiveTargetId
      ? allClassrooms.find((c) => String(c.id) === effectiveTargetId) ?? null
      : null;

  // ─── Handlers ───────────────────────────────────────────────────────────────

  function handleSourceChange(val: string) {
    setSourceClassroomId(val);
    setSelectedStudentIds(new Set());
    setTargetClassroomId('');
    setShowCreateNextYear(false);
    setPromotionResult(null);
  }

  function handleTargetChange(val: string) {
    setTargetClassroomId(val);
  }

  function toggleStudent(id: number) {
    setSelectedStudentIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectAll() {
    if (selectedStudentIds.size === students.length) {
      setSelectedStudentIds(new Set());
    } else {
      setSelectedStudentIds(new Set(students.map((s) => s.id)));
    }
  }

  function handlePromote() {
    if (!sourceClassroomId || !effectiveTargetId || selectedStudentIds.size === 0) return;
    bulkPromote.mutate(
      {
        source_classroom_id: Number(sourceClassroomId),
        target_classroom_id: Number(effectiveTargetId),
        student_ids: Array.from(selectedStudentIds),
      },
      {
        onSuccess: (result) => {
          setPromotionResult(result);
          setShowConfirm(false);
        },
      },
    );
  }

  function handleReset() {
    setSourceClassroomId('');
    setTargetClassroomId('');
    setSelectedStudentIds(new Set());
    setShowCreateNextYear(false);
    setPromotionResult(null);
  }

  function handleCreateNextYearSuccess() {
    setShowCreateNextYear(false);
  }

  // ─── Derived state ───────────────────────────────────────────────────────────

  const allSelected = students.length > 0 && selectedStudentIds.size === students.length;
  const someSelected = selectedStudentIds.size > 0 && !allSelected;
  const canConfirm = !!sourceClassroomId && !!effectiveTargetId && selectedStudentIds.size > 0;

  const sourceClassroomInfo = preview?.source_classroom;

  // ─── Permission guard ────────────────────────────────────────────────────────

  if (!canPromote) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Student Promotions"
          description="Promote students to next year's classrooms"
          breadcrumbs={[{ label: 'Promotions' }]}
        />
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            You do not have permission to promote students.
          </CardContent>
        </Card>
      </div>
    );
  }

  // ─── Post-promotion result ───────────────────────────────────────────────────

  if (promotionResult) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Student Promotions"
          description="Promote students to next year's classrooms"
          breadcrumbs={[{ label: 'Promotions' }]}
        />
        <PromotionResult
          promotedCount={promotionResult.promoted_count}
          skippedCount={promotionResult.skipped_count}
          skippedIds={promotionResult.skipped_ids}
          onReset={handleReset}
        />
      </div>
    );
  }

  // ─── Main wizard ─────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student Promotions"
        description="Promote students to next year's classrooms in bulk"
        breadcrumbs={[{ label: 'Promotions' }]}
      />

      {/* Step 1 — Select Source Classroom */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <span className="inline-flex size-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
              1
            </span>
            Select Source Classroom
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="max-w-sm">
            <FormSelect
              label="Source Classroom"
              name="source_classroom_id"
              value={sourceClassroomId}
              onChange={handleSourceChange}
              options={classroomOptions}
              placeholder="Select classroom to promote from..."
            />
          </div>
        </CardContent>
      </Card>

      {/* Step 2 — Preview Students */}
      {sourceClassroomId && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <span className="inline-flex size-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                  2
                </span>
                Select Students to Promote
              </CardTitle>
              {!previewLoading && students.length > 0 && (
                <span className="text-sm text-muted-foreground">
                  {selectedStudentIds.size} / {students.length} selected
                </span>
              )}
            </div>

            {/* Source classroom info */}
            {!previewLoading && sourceClassroomInfo && (
              <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <Users className="size-3.5" />
                <span>
                  <span className="font-medium text-foreground">{sourceClassroomInfo.name} {sourceClassroomInfo.section}</span>
                  {' '}· Academic Year:{' '}
                  <span className="font-medium text-foreground">{sourceClassroomInfo.academic_year}</span>
                </span>
              </div>
            )}
          </CardHeader>

          <CardContent className="pt-0">
            {previewLoading ? (
              <StudentTableSkeleton />
            ) : students.length === 0 ? (
              <div className="py-12 text-center text-sm text-muted-foreground">
                <Users className="mx-auto mb-3 size-8 opacity-40" />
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
                          ref={(el) => {
                            if (el) el.indeterminate = someSelected;
                          }}
                          onChange={toggleSelectAll}
                          aria-label="Select all students"
                          className="cursor-pointer rounded"
                        />
                      </th>
                      <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">
                        Admission #
                      </th>
                      <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">
                        Name
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {students.map((student) => {
                      const isSelected = selectedStudentIds.has(student.id);
                      return (
                        <tr
                          key={student.id}
                          className="cursor-pointer border-b transition-colors hover:bg-muted/20"
                          onClick={() => toggleStudent(student.id)}
                        >
                          <td className="px-4 py-2.5 text-center">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleStudent(student.id)}
                              onClick={(e) => e.stopPropagation()}
                              className="cursor-pointer rounded"
                            />
                          </td>
                          <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">
                            #{student.admission_number}
                          </td>
                          <td className="px-4 py-2.5 font-medium">
                            {studentFullName(student)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Step 3 — Select Target Classroom */}
      {sourceClassroomId && !previewLoading && students.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <span className="inline-flex size-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                3
              </span>
              Select Target Classroom
            </CardTitle>
          </CardHeader>

          <CardContent className="pt-0 space-y-4">
            {/* Suggested target */}
            {suggestedTarget && (
              <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-muted/30 px-4 py-3 text-sm">
                <CheckCircle2 className="size-4 shrink-0 text-green-500" />
                <span className="text-muted-foreground">Suggested target:</span>
                <span className="font-medium">{classroomLabel(suggestedTarget)}</span>
                {!targetClassroomId && (
                  <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
                    Pre-selected
                  </span>
                )}
              </div>
            )}

            {/* Manual target override */}
            <div className="max-w-sm">
              <FormSelect
                label={suggestedTarget ? 'Or choose a different target' : 'Target Classroom'}
                name="target_classroom_id"
                value={effectiveTargetId}
                onChange={handleTargetChange}
                options={classroomOptions.filter((o) => o.value !== sourceClassroomId)}
                placeholder="Select target classroom..."
              />
            </div>

            {/* Create next year classrooms */}
            {!showCreateNextYear ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowCreateNextYear(true)}
              >
                <Plus className="mr-1.5 size-3.5" />
                Create Next Year Classrooms
              </Button>
            ) : (
              <CreateNextYearForm
                onSuccess={handleCreateNextYearSuccess}
                onCancel={() => setShowCreateNextYear(false)}
              />
            )}
          </CardContent>
        </Card>
      )}

      {/* Step 4 — Confirm & Promote */}
      {canConfirm && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <span className="inline-flex size-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                4
              </span>
              Confirm & Promote
            </CardTitle>
          </CardHeader>

          <CardContent className="pt-0">
            {/* Summary */}
            <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-border bg-muted/30 px-4 py-3 text-sm">
              <span className="font-semibold text-foreground">
                {selectedStudentIds.size} student(s)
              </span>
              <ArrowRight className="size-4 text-muted-foreground" />
              <div className="flex items-center gap-1 text-muted-foreground">
                <span>{sourceClassroomInfo ? classroomLabel(sourceClassroomInfo) : 'Source'}</span>
                <ChevronRight className="size-3" />
                <span className="font-medium text-foreground">
                  {targetClassroomInfo
                    ? classroomLabel(targetClassroomInfo)
                    : effectiveTargetId
                      ? 'Selected Target'
                      : '—'}
                </span>
              </div>
            </div>

            <div className="flex justify-end">
              <Button
                onClick={() => setShowConfirm(true)}
                disabled={bulkPromote.isPending}
              >
                <Users className="mr-1.5 size-4" />
                Promote {selectedStudentIds.size} Student(s)
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Confirmation dialog */}
      <ConfirmDialog
        open={showConfirm}
        onOpenChange={setShowConfirm}
        variant="default"
        title="Confirm Promotion"
        description={`This will promote ${selectedStudentIds.size} student(s) from ${
          sourceClassroomInfo ? classroomLabel(sourceClassroomInfo) : 'the source classroom'
        } to ${
          targetClassroomInfo
            ? classroomLabel(targetClassroomInfo)
            : 'the target classroom'
        }. Students already in the target classroom will be skipped. This action cannot be undone.`}
        confirmLabel={bulkPromote.isPending ? 'Promoting...' : `Promote ${selectedStudentIds.size} Student(s)`}
        onConfirm={handlePromote}
        isLoading={bulkPromote.isPending}
      />

      {/* Prompt when no classroom selected */}
      {!sourceClassroomId && (
        <div className="rounded-lg border border-dashed border-border py-16 text-center text-sm text-muted-foreground">
          <Users className="mx-auto mb-3 size-8 opacity-40" />
          Select a source classroom above to begin promoting students.
        </div>
      )}
    </div>
  );
}
