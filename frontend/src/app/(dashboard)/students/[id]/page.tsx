'use client';

import { useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { Pencil, Trash2, User } from 'lucide-react';

import { PageHeader } from '@/components/molecules/PageHeader';
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useStudent, useDeleteStudent } from '@/hooks/useStudents';
import { usePermission } from '@/hooks/usePermission';
import { PERMISSIONS } from '@/lib/permissions';

type Tab = 'overview' | 'attendance' | 'marks' | 'fees' | 'parents';

const TABS: { id: Tab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'attendance', label: 'Attendance' },
  { id: 'marks', label: 'Marks' },
  { id: 'fees', label: 'Fees' },
  { id: 'parents', label: 'Parents' },
];

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{label}</dt>
      <dd className="text-sm text-foreground">{value ?? <span className="text-muted-foreground">—</span>}</dd>
    </div>
  );
}

function formatDate(dateStr?: string) {
  if (!dateStr) return undefined;
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
  });
}

export default function StudentDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { can } = usePermission();

  const studentId = Number(params.id);
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  const { data: student, isLoading } = useStudent(studentId);
  const deleteStudent = useDeleteStudent();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-8 w-64" />
        </div>
        <Skeleton className="h-40 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (!student) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <User className="size-12 text-muted-foreground/40 mb-4" />
        <h2 className="text-lg font-semibold">Student not found</h2>
        <p className="mt-1 text-sm text-muted-foreground">This student may have been deleted or does not exist.</p>
        <Button className="mt-4" variant="outline" onClick={() => router.push('/students')}>
          Back to Students
        </Button>
      </div>
    );
  }

  const fullName = `${student.first_name}${student.middle_name ? ' ' + student.middle_name : ''} ${student.last_name}`;
  const initials = `${student.first_name[0]}${student.last_name[0]}`.toUpperCase();

  const genderLabel: Record<string, string> = { MALE: 'Male', FEMALE: 'Female', OTHER: 'Other' };
  const genderColor: Record<string, string> = {
    MALE: 'bg-blue-100 text-blue-700',
    FEMALE: 'bg-pink-100 text-pink-700',
    OTHER: 'bg-purple-100 text-purple-700',
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={fullName}
        description={`Admission No: ${student.admission_number}`}
        breadcrumbs={[
          { label: 'Students', href: '/students' },
          { label: fullName },
        ]}
      />

      {/* ── Header Card ── */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            {/* Avatar + Info */}
            <div className="flex items-center gap-4">
              <div className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xl font-bold text-primary">
                {initials}
              </div>
              <div>
                <h2 className="text-lg font-semibold leading-tight">{fullName}</h2>
                <p className="text-sm text-muted-foreground">
                  {student.classroom
                    ? `${student.classroom.name} — ${student.classroom.section}`
                    : 'No classroom assigned'}
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${genderColor[student.gender] ?? 'bg-muted text-muted-foreground'}`}>
                    {genderLabel[student.gender] ?? student.gender}
                  </span>
                  {student.is_deleted ? (
                    <span className="inline-flex items-center rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-medium text-destructive">
                      Deleted
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
                      Active
                    </span>
                  )}
                  {student.blood_group && (
                    <span className="inline-flex items-center rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-600">
                      {student.blood_group}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex shrink-0 items-center gap-2">
              {can(PERMISSIONS.STUDENT_UPDATE) && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => router.push(`/students/${studentId}/edit`)}
                >
                  <Pencil className="mr-1.5 size-3.5" />
                  Edit
                </Button>
              )}
              {can(PERMISSIONS.STUDENT_DELETE) && (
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
        </CardContent>
      </Card>

      {/* ── Tab Navigation ── */}
      <div className="border-b border-border">
        <nav className="-mb-px flex gap-1 overflow-x-auto">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`whitespace-nowrap px-4 py-2.5 text-sm font-medium transition-colors border-b-2 ${
                activeTab === tab.id
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* ── Tab Content ── */}
      {activeTab === 'overview' && (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {/* Personal Information */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Personal Information</CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="grid grid-cols-2 gap-4">
                  <InfoRow label="First Name" value={student.first_name} />
                  <InfoRow label="Last Name" value={student.last_name} />
                  {student.middle_name && (
                    <InfoRow label="Middle Name" value={student.middle_name} />
                  )}
                  <InfoRow label="Gender" value={genderLabel[student.gender]} />
                  <InfoRow label="Date of Birth" value={formatDate(student.date_of_birth)} />
                  <InfoRow label="Blood Group" value={student.blood_group} />
                  <InfoRow label="Admission No." value={student.admission_number} />
                  <InfoRow label="Admission Date" value={formatDate(student.admission_date)} />
                  <InfoRow label="Joining Date" value={formatDate(student.joining_date)} />
                  <InfoRow label="Enrolled On" value={formatDate(student.created_at)} />
                </dl>
              </CardContent>
            </Card>

            {/* Address */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Address</CardTitle>
              </CardHeader>
              <CardContent>
                {student.address ? (
                  <dl className="grid grid-cols-2 gap-4">
                    <InfoRow label="Street" value={student.address.street} />
                    <InfoRow label="Landmark" value={student.address.landmark} />
                    <InfoRow label="City" value={student.address.city} />
                    <InfoRow label="State" value={student.address.state} />
                    <InfoRow label="Pincode" value={student.address.pincode} />
                    <InfoRow label="Country" value={student.address.country} />
                  </dl>
                ) : (
                  <p className="text-sm text-muted-foreground">No address on record.</p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Quick Stats */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Quick Stats</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-6 text-center">
                <div>
                  <p className="text-2xl font-bold text-primary">92%</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">Attendance</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-muted-foreground">N/A</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">Avg. Marks</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-muted-foreground">N/A</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">Fee Status</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab !== 'overview' && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <p className="text-sm font-medium text-muted-foreground">
              {TABS.find((t) => t.id === activeTab)?.label} — Coming soon
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              This section is under development.
            </p>
          </CardContent>
        </Card>
      )}

      {/* ── Delete Confirm ── */}
      <ConfirmDialog
        open={showDeleteDialog}
        onOpenChange={setShowDeleteDialog}
        title="Delete Student"
        description={`Are you sure you want to delete ${fullName}? This action cannot be undone.`}
        confirmLabel="Delete Student"
        variant="destructive"
        isLoading={deleteStudent.isPending}
        onConfirm={() => {
          deleteStudent.mutate(studentId, {
            onSuccess: () => router.push('/students'),
          });
        }}
      />
    </div>
  );
}
