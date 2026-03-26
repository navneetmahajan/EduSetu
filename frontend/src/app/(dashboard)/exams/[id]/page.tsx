'use client';

import { useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { Pencil, Trash2, FileText } from 'lucide-react';

import { PageHeader } from '@/components/molecules/PageHeader';
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useExam, useDeleteExam } from '@/hooks/useExams';
import { usePermission } from '@/hooks/usePermission';
import { PERMISSIONS } from '@/lib/permissions';
import type { ExamType } from '@/lib/api/exams';

// ─── Type config ──────────────────────────────────────────────────────────────

const EXAM_TYPE_LABELS: Record<ExamType, string> = {
  UNIT_TEST: 'Unit Test',
  MID_TERM: 'Mid Term',
  FINAL: 'Final',
  QUARTERLY: 'Quarterly',
};

const EXAM_TYPE_COLORS: Record<ExamType, string> = {
  UNIT_TEST: 'bg-blue-100 text-blue-700',
  MID_TERM: 'bg-yellow-100 text-yellow-700',
  FINAL: 'bg-red-100 text-red-700',
  QUARTERLY: 'bg-purple-100 text-purple-700',
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDate(dateStr?: string) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd className="text-sm text-foreground">
        {value ?? <span className="text-muted-foreground">—</span>}
      </dd>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function ExamDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { can } = usePermission();

  const examId = Number(params.id);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  const { data: exam, isLoading } = useExam(examId);
  const deleteExam = useDeleteExam();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-8 w-64" />
        </div>
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  }

  if (!exam) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <FileText className="mb-4 size-12 text-muted-foreground/40" />
        <h2 className="text-lg font-semibold">Exam not found</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          This exam may have been deleted or does not exist.
        </p>
        <Button className="mt-4" variant="outline" onClick={() => router.push('/exams')}>
          Back to Exams
        </Button>
      </div>
    );
  }

  const examType = exam.exam_type as ExamType;
  const typeLabel = EXAM_TYPE_LABELS[examType] ?? examType;
  const typeColor = EXAM_TYPE_COLORS[examType] ?? 'bg-muted text-muted-foreground';

  return (
    <div className="space-y-6">
      <PageHeader
        title={exam.name}
        description={`${typeLabel} · ${exam.academic_year}`}
        breadcrumbs={[
          { label: 'Exams', href: '/exams' },
          { label: exam.name },
        ]}
      />

      {/* Exam Info Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Exam Details</CardTitle>
            <div className="flex items-center gap-2">
              {can(PERMISSIONS.EXAM_UPDATE) && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => router.push(`/exams?edit=${examId}`)}
                >
                  <Pencil className="mr-1.5 size-3.5" />
                  Edit
                </Button>
              )}
              {can(PERMISSIONS.EXAM_DELETE) && (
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
            <InfoRow label="Name" value={exam.name} />
            <InfoRow
              label="Type"
              value={
                <span
                  className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${typeColor}`}
                >
                  {typeLabel}
                </span>
              }
            />
            <InfoRow
              label="Academic Year"
              value={
                <Badge variant="outline" className="font-mono text-xs">
                  {exam.academic_year}
                </Badge>
              }
            />
            <InfoRow label="Start Date" value={formatDate(exam.start_date)} />
            <InfoRow label="End Date" value={formatDate(exam.end_date)} />
            <InfoRow label="Created On" value={formatDate(exam.created_at)} />
          </dl>

          {exam.is_deleted && (
            <div className="mt-4 rounded-lg bg-destructive/10 px-4 py-2.5 text-sm text-destructive">
              This exam has been deleted and is no longer active.
            </div>
          )}
        </CardContent>
      </Card>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={showDeleteDialog}
        onOpenChange={setShowDeleteDialog}
        title="Delete Exam"
        description={`Are you sure you want to delete "${exam.name}"? This action cannot be undone.`}
        confirmLabel="Delete Exam"
        variant="destructive"
        isLoading={deleteExam.isPending}
        onConfirm={() => {
          deleteExam.mutate(examId, {
            onSuccess: () => router.push('/exams'),
          });
        }}
      />
    </div>
  );
}
