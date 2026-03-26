'use client';

import { useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { Pencil, Trash2 } from 'lucide-react';

import { PageHeader } from '@/components/molecules/PageHeader';
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useTeacher, useDeleteTeacher } from '@/hooks/useTeachers';
import { usePermission } from '@/hooks/usePermission';
import { PERMISSIONS } from '@/lib/permissions';

const TYPE_BADGE_STYLES: Record<string, string> = {
  PGT: 'bg-blue-100 text-blue-700',
  TGT: 'bg-green-100 text-green-700',
  NTT: 'bg-purple-100 text-purple-700',
};

const TABS = ['Overview', 'Subjects', 'Classes', 'Attendance'] as const;
type Tab = (typeof TABS)[number];

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
      <span className="text-sm text-foreground">{value ?? '—'}</span>
    </div>
  );
}

export default function TeacherDetailPage() {
  const router = useRouter();
  const params = useParams();
  const id = Number(params.id);
  const { can } = usePermission();

  const [activeTab, setActiveTab] = useState<Tab>('Overview');
  const [showDelete, setShowDelete] = useState(false);

  const { data: teacher, isLoading } = useTeacher(id);
  const deleteTeacher = useDeleteTeacher();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (!teacher) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <p className="text-lg font-medium text-foreground">Teacher not found</p>
        <p className="mt-1 text-sm text-muted-foreground">The teacher you are looking for does not exist or has been removed.</p>
        <Button className="mt-4" variant="outline" onClick={() => router.push('/teachers')}>
          Back to Teachers
        </Button>
      </div>
    );
  }

  const fullName = `${teacher.first_name}${teacher.middle_name ? ' ' + teacher.middle_name : ''} ${teacher.last_name}`;
  const initials = `${teacher.first_name[0] ?? ''}${teacher.last_name[0] ?? ''}`.toUpperCase();

  const handleDelete = () => {
    deleteTeacher.mutate(teacher.id, {
      onSuccess: () => router.push('/teachers'),
    });
  };

  const formattedJoiningDate = teacher.joining_date
    ? new Date(teacher.joining_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
    : undefined;

  return (
    <div>
      <PageHeader
        title={fullName}
        breadcrumbs={[
          { label: 'Teachers', href: '/teachers' },
          { label: fullName },
        ]}
      />

      {/* Header Card */}
      <Card className="mb-6">
        <CardContent className="pt-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              {/* Avatar */}
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary/10 text-lg font-semibold text-primary">
                {initials}
              </div>
              {/* Identity */}
              <div>
                <h2 className="text-xl font-semibold text-foreground">{fullName}</h2>
                <p className="text-sm text-muted-foreground">{teacher.department}</p>
                <div className="mt-1 flex items-center gap-2">
                  <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${TYPE_BADGE_STYLES[teacher.type] ?? 'bg-gray-100 text-gray-700'}`}>
                    {teacher.type}
                  </span>
                  {teacher.qualification && (
                    <span className="text-xs text-muted-foreground">{teacher.qualification}</span>
                  )}
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2">
              {can(PERMISSIONS.TEACHER_UPDATE) && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => router.push(`/teachers/${teacher.id}/edit`)}
                >
                  <Pencil className="size-4" />
                  Edit
                </Button>
              )}
              {can(PERMISSIONS.TEACHER_DELETE) && (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setShowDelete(true)}
                >
                  <Trash2 className="size-4" />
                  Delete
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tab Navigation */}
      <div className="mb-6 border-b border-border">
        <nav className="flex gap-0" aria-label="Teacher detail tabs">
          {TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`relative px-4 py-2.5 text-sm font-medium transition-colors ${
                activeTab === tab
                  ? 'text-primary after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-primary'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {tab}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab Content */}
      {activeTab === 'Overview' && (
        <div className="grid gap-6 md:grid-cols-2">
          {/* Personal Information */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Personal Information</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <InfoRow label="Gender" value={teacher.gender} />
              <InfoRow label="Joining Date" value={formattedJoiningDate} />
              <InfoRow label="Email" value={teacher.user?.email} />
              <InfoRow label="Mobile" value={teacher.user?.mobile_number} />
            </CardContent>
          </Card>

          {/* Professional Details */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Professional Details</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <InfoRow label="Teacher Type" value={teacher.type} />
              <InfoRow label="Department" value={teacher.department} />
              <InfoRow label="Qualification" value={teacher.qualification} />
            </CardContent>
          </Card>

          {/* Address */}
          {teacher.address && (
            <Card className="md:col-span-2">
              <CardHeader>
                <CardTitle className="text-base">Address</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <InfoRow label="Street" value={teacher.address.street} />
                <InfoRow label="Landmark" value={teacher.address.landmark} />
                <InfoRow label="City" value={teacher.address.city} />
                <InfoRow label="State" value={teacher.address.state} />
                <InfoRow label="Pincode" value={teacher.address.pincode} />
                <InfoRow label="Country" value={teacher.address.country} />
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {activeTab !== 'Overview' && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-20 text-center">
            <p className="text-base font-medium text-foreground">{activeTab}</p>
            <p className="mt-1 text-sm text-muted-foreground">This section is coming soon.</p>
          </CardContent>
        </Card>
      )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={showDelete}
        onOpenChange={setShowDelete}
        title="Delete Teacher"
        description={`Are you sure you want to delete ${fullName}? This action cannot be undone.`}
        confirmLabel="Delete"
        variant="destructive"
        isLoading={deleteTeacher.isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
