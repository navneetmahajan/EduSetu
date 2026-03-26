'use client';

import { useRouter } from 'next/navigation';
import { Building2, Users, GraduationCap, CheckCircle, XCircle } from 'lucide-react';

import { StatCard } from '@/components/molecules/StatCard';
import { PageHeader } from '@/components/molecules/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { usePlatformStats, useSchools } from '@/hooks/useSchools';
import type { SchoolWithCounts } from '@/types/models';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDate(dateStr?: string) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

const SCHOOL_TYPE_LABELS: Record<string, string> = {
  K12: 'K-12',
  COACHING: 'Coaching',
  COLLEGE: 'College',
  PRESCHOOL: 'Preschool',
};

const PLAN_COLORS: Record<string, string> = {
  FREE_TRIAL: 'bg-yellow-100 text-yellow-700',
  PRO: 'bg-green-100 text-green-700',
};

// ─── Recent Schools Table ─────────────────────────────────────────────────────

function RecentSchoolsTable({
  schools,
  isLoading,
  onRowClick,
}: {
  schools: SchoolWithCounts[];
  isLoading: boolean;
  onRowClick: (school: SchoolWithCounts) => void;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-muted/50">
            <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">School Name</th>
            <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Type</th>
            <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Plan</th>
            <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Status</th>
            <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Created At</th>
          </tr>
        </thead>
        <tbody>
          {isLoading ? (
            Array.from({ length: 5 }).map((_, i) => (
              <tr key={i} className="border-b">
                {Array.from({ length: 5 }).map((_, j) => (
                  <td key={j} className="px-4 py-3">
                    <Skeleton className="h-4 w-full" />
                  </td>
                ))}
              </tr>
            ))
          ) : schools.length === 0 ? (
            <tr>
              <td colSpan={5} className="px-4 py-12 text-center text-muted-foreground">
                No schools found.
              </td>
            </tr>
          ) : (
            schools.map((school) => (
              <tr
                key={school.id}
                className="border-b transition-colors hover:bg-muted/30 cursor-pointer"
                onClick={() => onRowClick(school)}
              >
                <td className="px-4 py-3 font-medium">{school.name}</td>
                <td className="px-4 py-3">
                  <Badge variant="outline" className="text-xs">
                    {SCHOOL_TYPE_LABELS[school.school_type] ?? school.school_type}
                  </Badge>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${PLAN_COLORS[school.subscription_plan] ?? 'bg-muted text-muted-foreground'}`}
                  >
                    {school.subscription_plan === 'FREE_TRIAL' ? 'Free Trial' : 'Pro'}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {school.is_active ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-green-700">
                      <CheckCircle className="h-3.5 w-3.5" /> Active
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-red-600">
                      <XCircle className="h-3.5 w-3.5" /> Inactive
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-muted-foreground">{formatDate(school.created_at)}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function PlatformDashboardPage() {
  const router = useRouter();
  const { data: stats, isLoading: statsLoading } = usePlatformStats();
  const { data: recentSchoolsData, isLoading: schoolsLoading } = useSchools({ limit: 10, page: 1 });

  const recentSchools: SchoolWithCounts[] = recentSchoolsData?.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Overview"
        description="Manage all schools and global platform settings."
        breadcrumbs={[{ label: 'Platform Dashboard' }]}
      />

      {/* Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <StatCard
          label="Total Schools"
          value={statsLoading ? '—' : (stats?.totalSchools ?? 0)}
          icon={<Building2 className="h-5 w-5" />}
        />
        <StatCard
          label="Active Schools"
          value={statsLoading ? '—' : (stats?.activeSchools ?? 0)}
          icon={<CheckCircle className="h-5 w-5" />}
        />
        <StatCard
          label="Inactive Schools"
          value={statsLoading ? '—' : (stats?.inactiveSchools ?? 0)}
          icon={<XCircle className="h-5 w-5" />}
        />
        <StatCard
          label="Total Students"
          value={statsLoading ? '—' : (stats?.totalStudents ?? 0)}
          icon={<Users className="h-5 w-5" />}
        />
        <StatCard
          label="Total Teachers"
          value={statsLoading ? '—' : (stats?.totalTeachers ?? 0)}
          icon={<GraduationCap className="h-5 w-5" />}
        />
      </div>

      {/* Plan Breakdown */}
      {!statsLoading && stats?.schoolsByPlan && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Schools by Plan</CardTitle>
            </CardHeader>
            <CardContent className="flex gap-8">
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">Free Trial</span>
                <span className="text-2xl font-bold text-es-neutral-900">
                  {stats.schoolsByPlan['FREE_TRIAL'] ?? 0}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">Pro</span>
                <span className="text-2xl font-bold text-es-neutral-900">
                  {stats.schoolsByPlan['PRO'] ?? 0}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Recent Schools */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent Schools</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <RecentSchoolsTable
            schools={recentSchools}
            isLoading={schoolsLoading}
            onRowClick={(school) => router.push(`/platform/schools/${school.id}`)}
          />
        </CardContent>
      </Card>
    </div>
  );
}
