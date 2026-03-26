'use client';

import { useParams, useRouter } from 'next/navigation';
import { Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { PageHeader } from '@/components/molecules/PageHeader';
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';

import { useSubject, useDeleteSubject } from '@/hooks/useSubjects';
import { usePermission } from '@/hooks/usePermission';
import { PERMISSIONS } from '@/lib/permissions';

// ─── Detail field helper ──────────────────────────────────────────────────────

interface DetailFieldProps {
  label: string;
  value: React.ReactNode;
}

function DetailField({ label, value }: DetailFieldProps) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd className="text-sm text-foreground">{value}</dd>
    </div>
  );
}

// ─── Skeleton loader ──────────────────────────────────────────────────────────

function SubjectDetailSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-80" />
      </div>
      <Card>
        <CardHeader>
          <Skeleton className="h-5 w-32" />
        </CardHeader>
        <CardContent>
          <div className="grid gap-6 sm:grid-cols-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex flex-col gap-1">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-4 w-32" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function SubjectDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { can } = usePermission();

  const subjectId = Number(params.id);
  const { data: subject, isLoading } = useSubject(subjectId);
  const deleteSubject = useDeleteSubject();

  const [deleteOpen, setDeleteOpen] = useState(false);

  function handleDeleteConfirm() {
    deleteSubject.mutate(subjectId, {
      onSuccess: () => {
        setDeleteOpen(false);
        router.push('/subjects');
      },
    });
  }

  if (isLoading) {
    return <SubjectDetailSkeleton />;
  }

  if (!subject) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <p className="text-lg font-medium">Subject not found</p>
        <p className="mt-1 text-sm text-muted-foreground">
          This subject may have been deleted or you may not have permission to view it.
        </p>
        <Button variant="outline" className="mt-4" onClick={() => router.push('/subjects')}>
          Back to Subjects
        </Button>
      </div>
    );
  }

  const subjectName = subject.subject_catalog?.name ?? `Subject #${subject.id}`;
  const subjectCode = subject.subject_catalog?.code;

  const teacherName =
    subject.teacher?.user
      ? `${subject.teacher.user.first_name} ${subject.teacher.user.last_name}`
      : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={subjectName}
        description={subjectCode ? `Subject code: ${subjectCode}` : undefined}
        breadcrumbs={[
          { label: 'Subjects', href: '/subjects' },
          { label: subjectName },
        ]}
      />

      {/* Action buttons */}
      <div className="flex items-center gap-2">
        {can(PERMISSIONS.SUBJECT_UPDATE) && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push('/subjects')}
          >
            <Pencil className="mr-1.5 size-3.5" />
            Edit
          </Button>
        )}
        {can(PERMISSIONS.SUBJECT_DELETE) && (
          <Button
            variant="destructive"
            size="sm"
            onClick={() => setDeleteOpen(true)}
          >
            <Trash2 className="mr-1.5 size-3.5" />
            Delete
          </Button>
        )}
      </div>

      {/* Info card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Subject Details</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-6 sm:grid-cols-2">
            <DetailField
              label="Subject Name"
              value={
                <span className="font-medium">{subjectName}</span>
              }
            />

            <DetailField
              label="Subject Code"
              value={
                subjectCode ? (
                  <Badge variant="secondary" className="font-mono text-xs">
                    {subjectCode}
                  </Badge>
                ) : (
                  <span className="text-muted-foreground">—</span>
                )
              }
            />

            <DetailField
              label="Classroom ID"
              value={`Class #${subject.class_id}`}
            />

            <DetailField
              label="Teacher"
              value={
                teacherName ?? (
                  <span className="text-muted-foreground">Not assigned</span>
                )
              }
            />

            <DetailField
              label="Passing Marks"
              value={
                subject.passing_marks != null ? (
                  <span className="font-medium tabular-nums">
                    {subject.passing_marks}
                  </span>
                ) : (
                  <span className="text-muted-foreground">—</span>
                )
              }
            />

            <DetailField
              label="Status"
              value={
                subject.is_deleted ? (
                  <Badge variant="destructive">Deleted</Badge>
                ) : (
                  <Badge variant="secondary" className="text-emerald-600">
                    Active
                  </Badge>
                )
              }
            />
          </dl>
        </CardContent>
      </Card>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete Subject"
        description={`Are you sure you want to delete "${subjectName}"? This action cannot be undone.`}
        confirmLabel="Delete"
        onConfirm={handleDeleteConfirm}
        isLoading={deleteSubject.isPending}
      />
    </div>
  );
}
