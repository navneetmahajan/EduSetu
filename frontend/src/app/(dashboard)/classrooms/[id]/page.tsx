'use client';

import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { Pencil, Trash2, Users, BookOpen, ArrowLeft } from 'lucide-react';

import { PageHeader } from '@/components/molecules/PageHeader';
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

import { useClassroom, useDeleteClassroom } from '@/hooks/useClassrooms';
import { usePermission } from '@/hooks/usePermission';
import { PERMISSIONS } from '@/lib/permissions';

// ─── Loading skeleton ─────────────────────────────────────────────────────────

function DetailSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-64" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="space-y-1.5">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-5 w-32" />
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Info row ─────────────────────────────────────────────────────────────────

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="space-y-0.5">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="text-sm text-foreground">{value ?? '—'}</p>
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function ClassroomDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { can } = usePermission();

  const id = Number(params.id);

  const { data: classroom, isLoading, isError } = useClassroom(id);
  const deleteClassroom = useDeleteClassroom();

  const [deleteOpen, setDeleteOpen] = useState(false);

  const canEdit = can(PERMISSIONS.CLASSROOM_UPDATE);
  const canDelete = can(PERMISSIONS.CLASSROOM_DELETE);

  const handleDelete = () => {
    deleteClassroom.mutate(id, {
      onSuccess: () => {
        router.push('/classrooms');
      },
    });
  };

  // ── Error / not found ──
  if (isError) {
    return (
      <div className="space-y-6">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.push('/classrooms')}
          className="gap-1.5 text-muted-foreground"
        >
          <ArrowLeft className="size-4" />
          Back to Classrooms
        </Button>
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-center">
          <p className="text-sm text-destructive">
            Classroom not found or you don&apos;t have permission to view it.
          </p>
        </div>
      </div>
    );
  }

  // ── Loading ──
  if (isLoading) {
    return (
      <div className="space-y-6">
        <Button
          variant="ghost"
          size="sm"
          className="gap-1.5 text-muted-foreground"
          disabled
        >
          <ArrowLeft className="size-4" />
          Back to Classrooms
        </Button>
        <DetailSkeleton />
      </div>
    );
  }

  if (!classroom) return null;

  const teacherName = classroom.class_teacher
    ? `${classroom.class_teacher.first_name} ${classroom.class_teacher.last_name}`
    : 'Not assigned';

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${classroom.name} — ${classroom.section}`}
        description={`Academic Year: ${classroom.academic_year}`}
        breadcrumbs={[
          { label: 'Classrooms', href: '/classrooms' },
          { label: `${classroom.name} ${classroom.section}` },
        ]}
      />

      {/* Action buttons */}
      <div className="flex items-center gap-2">
        {canEdit && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push('/classrooms')}
            className="gap-1.5"
          >
            <Pencil className="size-3.5" />
            Edit
          </Button>
        )}
        {canDelete && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setDeleteOpen(true)}
            className="gap-1.5 text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
          >
            <Trash2 className="size-3.5" />
            Delete
          </Button>
        )}
      </div>

      {/* Info Card */}
      <Card>
        <CardHeader className="border-b">
          <CardTitle>Classroom Details</CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <InfoRow label="Class Name" value={classroom.name} />
            <InfoRow label="Section" value={classroom.section} />
            <InfoRow label="Room Number" value={classroom.room_number} />
            <InfoRow label="Academic Year" value={classroom.academic_year} />
            <InfoRow label="Class Teacher" value={teacherName} />
            {classroom.student_count != null && (
              <InfoRow
                label="Total Students"
                value={
                  <span className="inline-flex items-center gap-1">
                    <Users className="size-3.5 text-muted-foreground" />
                    {classroom.student_count}
                  </span>
                }
              />
            )}
          </div>
        </CardContent>
      </Card>

      {/* Students Section */}
      <Card>
        <CardHeader className="border-b">
          <div className="flex items-center gap-2">
            <Users className="size-4 text-muted-foreground" />
            <CardTitle>Students</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="pt-4">
          <p className="text-sm text-muted-foreground">
            Student list will appear here.
          </p>
        </CardContent>
      </Card>

      {/* Subjects Section */}
      <Card>
        <CardHeader className="border-b">
          <div className="flex items-center gap-2">
            <BookOpen className="size-4 text-muted-foreground" />
            <CardTitle>Subjects</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="pt-4">
          <p className="text-sm text-muted-foreground">
            Assigned subjects will appear here.
          </p>
        </CardContent>
      </Card>

      {/* Delete confirmation */}
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete Classroom"
        description={`Are you sure you want to delete "${classroom.name} — ${classroom.section}"? This action cannot be undone and may affect enrolled students.`}
        confirmLabel="Delete"
        onConfirm={handleDelete}
        isLoading={deleteClassroom.isPending}
        variant="destructive"
      />
    </div>
  );
}
