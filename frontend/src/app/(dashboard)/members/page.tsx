'use client';

import { PageHeader } from '@/components/molecules/PageHeader';
import { MembersPanel } from '@/components/organisms/MembersPanel';
import { usePermission } from '@/hooks/usePermission';
import { PERMISSIONS } from '@/lib/permissions';
import { useAuthStore } from '@/stores/authStore';

export default function MembersPage() {
  const schoolId = useAuthStore((s) => s.user?.schoolId);
  const { can } = usePermission();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Members"
        description="Choose who can use this school's account and what they can do."
        breadcrumbs={[{ label: 'Dashboard', href: '/' }, { label: 'Members' }]}
      />
      {schoolId && can(PERMISSIONS.MEMBER_LIST) ? (
        <MembersPanel schoolId={schoolId} />
      ) : (
        <p className="text-sm text-muted-foreground">You do not have access to this school&apos;s members.</p>
      )}
    </div>
  );
}
