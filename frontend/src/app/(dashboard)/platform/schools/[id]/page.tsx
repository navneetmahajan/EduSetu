'use client';

import { useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { Building2, Users, GraduationCap, School, Bus } from 'lucide-react';

import { PageHeader } from '@/components/molecules/PageHeader';
import { MembersPanel } from '@/components/organisms/MembersPanel';
import { StatCard } from '@/components/molecules/StatCard';
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useSchool, useUpdateSchool, useDeleteSchool } from '@/hooks/useSchools';
import type { SubscriptionPlan, SchoolType } from '@/types/models';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDate(dateStr?: string) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

const SCHOOL_TYPE_LABELS: Record<SchoolType, string> = {
  K12: 'K-12',
  COACHING: 'Coaching',
  COLLEGE: 'College',
  PRESCHOOL: 'Preschool',
};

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

export default function SchoolDetailPage() {
  const params = useParams();
  const router = useRouter();

  const schoolId = Number(params.id);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  const { data: school, isLoading } = useSchool(schoolId);
  const updateSchool = useUpdateSchool();
  const deleteSchool = useDeleteSchool();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-8 w-64" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  }

  if (!school) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <Building2 className="mb-4 size-12 text-muted-foreground/40" />
        <h2 className="text-lg font-semibold">School not found</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          This school may have been deleted or does not exist.
        </p>
        <Button className="mt-4" variant="outline" onClick={() => router.push('/platform/schools')}>
          Back to Schools
        </Button>
      </div>
    );
  }

  function handleToggleActive() {
    updateSchool.mutate({ id: schoolId, data: { is_active: !school!.is_active } });
  }

  function handlePlanChange(plan: SubscriptionPlan) {
    updateSchool.mutate({ id: schoolId, data: { subscription_plan: plan } });
  }

  function handleDelete() {
    deleteSchool.mutate(schoolId, {
      onSuccess: () => router.push('/platform/schools'),
    });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={school.name}
        breadcrumbs={[
          { label: 'Platform', href: '/platform' },
          { label: 'Schools', href: '/platform/schools' },
          { label: school.name },
        ]}
      />

      {/* Count Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Students"
          value={school._count?.students ?? 0}
          icon={<Users className="h-5 w-5" />}
        />
        <StatCard
          label="Teachers"
          value={school._count?.teachers ?? 0}
          icon={<GraduationCap className="h-5 w-5" />}
        />
        <StatCard
          label="Classrooms"
          value={school._count?.classrooms ?? 0}
          icon={<School className="h-5 w-5" />}
        />
        <StatCard
          label="Buses"
          value={school._count?.buses ?? 0}
          icon={<Bus className="h-5 w-5" />}
        />
      </div>

      {/* School Info Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">School Details</CardTitle>
            <div className="flex items-center gap-2 flex-wrap">
              {/* Toggle Active / Inactive */}
              <Button
                variant={school.is_active ? 'outline' : 'default'}
                size="sm"
                onClick={handleToggleActive}
                disabled={updateSchool.isPending}
              >
                {updateSchool.isPending
                  ? 'Saving...'
                  : school.is_active
                    ? 'Deactivate'
                    : 'Activate'}
              </Button>

              {/* Change Plan */}
              <Select
                value={school.subscription_plan}
                onValueChange={(val) => handlePlanChange(val as SubscriptionPlan)}
                disabled={updateSchool.isPending}
              >
                <SelectTrigger className="h-8 w-36 text-xs">
                  <SelectValue placeholder="Change plan..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="FREE_TRIAL">Free Trial</SelectItem>
                  <SelectItem value="PRO">Pro</SelectItem>
                </SelectContent>
              </Select>

              {/* Delete */}
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setShowDeleteDialog(true)}
              >
                Delete
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          <dl className="grid grid-cols-2 gap-6 sm:grid-cols-3">
            <InfoRow label="School Name" value={school.name} />
            <InfoRow label="Code" value={<span className="font-mono">{school.code}</span>} />
            <InfoRow
              label="Type"
              value={SCHOOL_TYPE_LABELS[school.school_type] ?? school.school_type}
            />
            <InfoRow
              label="Plan"
              value={school.subscription_plan === 'FREE_TRIAL' ? 'Free Trial' : 'Pro'}
            />
            <InfoRow
              label="Status"
              value={
                school.is_active ? (
                  <span className="text-green-700 font-medium">Active</span>
                ) : (
                  <span className="text-red-600 font-medium">Inactive</span>
                )
              }
            />
            <InfoRow label="Email" value={school.email} />
            <InfoRow label="Mobile" value={school.mobile_number} />
            {school.establishment_year && (
              <InfoRow label="Established" value={school.establishment_year} />
            )}
            {school.affiliation_board && (
              <InfoRow label="Affiliation Board" value={school.affiliation_board} />
            )}
            {school.affiliation_number && (
              <InfoRow label="Affiliation No." value={school.affiliation_number} />
            )}
            <InfoRow label="Created On" value={formatDate(school.created_at)} />
          </dl>

          {school.address && (
            <div className="mt-6 border-t pt-4">
              <dt className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Address
              </dt>
              <dd className="text-sm text-foreground">
                {[
                  school.address.street,
                  school.address.landmark,
                  school.address.city,
                  school.address.state,
                  school.address.pincode,
                  school.address.country,
                ]
                  .filter(Boolean)
                  .join(', ')}
              </dd>
            </div>
          )}
        </CardContent>
      </Card>

      <MembersPanel schoolId={schoolId} />

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={showDeleteDialog}
        onOpenChange={setShowDeleteDialog}
        title="Delete School"
        description={`Are you sure you want to delete "${school.name}"? This action cannot be undone and will remove all associated data.`}
        confirmLabel="Delete School"
        variant="destructive"
        isLoading={deleteSchool.isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
