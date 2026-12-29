'use client';

import { useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Crown, Pencil, Plus, UserCheck, UserX } from 'lucide-react';

import { DataTable } from '@/components/organisms/DataTable';
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useDebounce } from '@/hooks/useDebounce';
import { useAddMember, useAssignableRoles, useMembers, useSetOwner, useUpdateMember } from '@/hooks/useMembers';
import { usePermission } from '@/hooks/usePermission';
import type { MobileLookup } from '@/lib/api/members';
import { PAGINATION_DEFAULTS } from '@/lib/constants';
import { PERMISSIONS } from '@/lib/permissions';
import { useAuthStore } from '@/stores/authStore';
import type { AppRole, SchoolMember } from '@/types/models';

const fullName = (member: SchoolMember) => `${member.user.first_name} ${member.user.last_name ?? ''}`.trim();

/** SCHOOL_ADMIN → School Admin. Custom role names are shown as the school wrote them. */
const roleLabel = (role: AppRole) =>
  role.is_system
    ? role.name.toLowerCase().split('_').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
    : role.name;

// ─── Form ─────────────────────────────────────────────────────────────────────

type FormMode = { type: 'add' } | { type: 'owner' } | { type: 'roles'; member: SchoolMember };

interface MemberFormProps {
  schoolId: number;
  mode: FormMode;
  isSubmitting: boolean;
  onSubmit: (lookup: MobileLookup, roleIds: number[]) => void;
}

function MemberForm({ schoolId, mode, isSubmitting, onSubmit }: MemberFormProps) {
  const [countryCode, setCountryCode] = useState('+91');
  const [mobile, setMobile] = useState('');
  const [roleIds, setRoleIds] = useState<number[]>(
    mode.type === 'roles' ? mode.member.roles.map((r) => r.role.id) : [],
  );
  const { data: roles = [], isLoading } = useAssignableRoles(schoolId);

  const needsUser = mode.type !== 'roles';
  const needsRoles = mode.type !== 'owner';
  const isValid =
    (!needsUser || (/^\+\d{1,4}$/.test(countryCode) && /^\d{10,15}$/.test(mobile))) &&
    (!needsRoles || roleIds.length > 0);

  function toggleRole(id: number) {
    setRoleIds((ids) => (ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]));
  }

  return (
    <form
      className="flex flex-col gap-4 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (isValid) onSubmit({ country_code: countryCode, mobile_number: mobile }, roleIds);
      }}
    >
      {needsUser && (
        <div className="space-y-1.5">
          <Label htmlFor="member-mobile">Mobile number</Label>
          <div className="flex gap-2">
            <Input
              aria-label="Country code"
              className="w-20"
              value={countryCode}
              onChange={(e) => setCountryCode(e.target.value.trim())}
            />
            <Input
              id="member-mobile"
              type="tel"
              placeholder="9876543210"
              value={mobile}
              onChange={(e) => setMobile(e.target.value.trim())}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            The number they registered with. They need an EduSetu account first.
          </p>
        </div>
      )}

      {needsRoles && (
        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-medium">Roles</legend>
          {isLoading && <p className="text-sm text-muted-foreground">Loading roles...</p>}
          {!isLoading && roles.length === 0 && (
            <p className="text-sm text-muted-foreground">No roles are available.</p>
          )}
          {roles.map((role) => (
            <label key={role.id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-4"
                checked={roleIds.includes(role.id)}
                onChange={() => toggleRole(role.id)}
              />
              {roleLabel(role)}
            </label>
          ))}
        </fieldset>
      )}

      <div className="mt-2 flex justify-end">
        <Button type="submit" disabled={!isValid || isSubmitting}>
          {isSubmitting ? 'Saving...' : 'Save'}
        </Button>
      </div>
    </form>
  );
}

const FORM_TEXT: Record<FormMode['type'], { title: string; description: string }> = {
  add: { title: 'Add Member', description: 'Give a registered user access to this school.' },
  owner: {
    title: 'Assign Owner',
    description: 'The owner has full access to the school. A school has exactly one owner.',
  },
  roles: { title: 'Change Roles', description: 'A member can do everything their roles allow, combined.' },
};

// ─── Panel ────────────────────────────────────────────────────────────────────

type PendingAction = { type: 'deactivate' | 'transfer'; member: SchoolMember };

/** Lists a school's members and manages their roles and the school owner. */
export function MembersPanel({ schoolId }: { schoolId: number }) {
  const { can } = usePermission();
  const currentUserId = useAuthStore((s) => s.user?.id);
  const canAdd = can(PERMISSIONS.MEMBER_CREATE);
  const canUpdate = can(PERMISSIONS.MEMBER_UPDATE);
  const canSetOwner = can(PERMISSIONS.SCHOOL_OWNER_UPDATE);

  const [page, setPage] = useState<number>(PAGINATION_DEFAULTS.page);
  const [limit, setLimit] = useState<number>(PAGINATION_DEFAULTS.limit);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [form, setForm] = useState<FormMode | null>(null);
  const [pending, setPending] = useState<PendingAction | null>(null);

  const members = useMembers(schoolId, { page, limit, search: debouncedSearch || undefined });
  const ownerQuery = useMembers(schoolId, { is_owner: true, limit: 1 });
  const owner = ownerQuery.data?.data[0];

  const addMember = useAddMember(schoolId);
  const updateMember = useUpdateMember(schoolId);
  const setOwner = useSetOwner(schoolId);
  const { mutate: mutateMember, isPending: isUpdating } = updateMember;

  function handleSubmit(lookup: MobileLookup, roleIds: number[]) {
    if (!form) return;
    const onSuccess = () => setForm(null);
    if (form.type === 'add') addMember.mutate({ ...lookup, role_ids: roleIds }, { onSuccess });
    else if (form.type === 'owner') setOwner.mutate(lookup, { onSuccess });
    else mutateMember({ id: form.member.id, data: { role_ids: roleIds } }, { onSuccess });
  }

  function handleConfirm() {
    if (!pending) return;
    const { type, member } = pending;
    if (type === 'deactivate') {
      mutateMember({ id: member.id, data: { is_active: false } });
    } else {
      setOwner.mutate({ country_code: member.user.country_code, mobile_number: member.user.mobile_number });
    }
  }

  const columns = useMemo<ColumnDef<SchoolMember, unknown>[]>(
    () => [
      {
        id: 'name',
        header: 'Name',
        cell: ({ row }) => (
          <div>
            <div className="font-medium">{fullName(row.original)}</div>
            <div className="text-xs text-muted-foreground">{row.original.user.email}</div>
          </div>
        ),
      },
      {
        id: 'mobile',
        header: 'Mobile',
        cell: ({ row }) => `${row.original.user.country_code} ${row.original.user.mobile_number}`,
      },
      {
        id: 'roles',
        header: 'Roles',
        cell: ({ row }) => (
          <div className="flex flex-wrap gap-1">
            {row.original.is_owner && <Badge>Owner</Badge>}
            {row.original.roles.map(({ role }) => (
              <Badge key={role.id} variant="secondary">{roleLabel(role)}</Badge>
            ))}
            {!row.original.is_owner && row.original.roles.length === 0 && (
              <span className="text-sm text-muted-foreground">No roles</span>
            )}
          </div>
        ),
      },
      {
        id: 'status',
        header: 'Status',
        cell: ({ row }) =>
          row.original.is_active ? 'Active' : <span className="text-muted-foreground">Deactivated</span>,
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => {
          const member = row.original;
          if (member.is_owner) return null;
          const editable = canUpdate && member.user_id !== currentUserId;
          return (
            <div className="flex items-center justify-end gap-1">
              {editable && (
                <Button
                  variant="ghost" size="icon-sm" title="Change roles" aria-label={`Change roles of ${fullName(member)}`}
                  onClick={() => setForm({ type: 'roles', member })}
                >
                  <Pencil className="size-4" />
                </Button>
              )}
              {canSetOwner && (
                <Button
                  variant="ghost" size="icon-sm" title="Make owner" aria-label={`Make ${fullName(member)} the owner`}
                  onClick={() => setPending({ type: 'transfer', member })}
                >
                  <Crown className="size-4" />
                </Button>
              )}
              {editable && (member.is_active ? (
                <Button
                  variant="ghost" size="icon-sm" title="Deactivate" aria-label={`Deactivate ${fullName(member)}`}
                  className="text-destructive hover:text-destructive"
                  onClick={() => setPending({ type: 'deactivate', member })}
                >
                  <UserX className="size-4" />
                </Button>
              ) : (
                <Button
                  variant="ghost" size="icon-sm" title="Reactivate" aria-label={`Reactivate ${fullName(member)}`}
                  disabled={isUpdating}
                  onClick={() => mutateMember({ id: member.id, data: { is_active: true } })}
                >
                  <UserCheck className="size-4" />
                </Button>
              ))}
            </div>
          );
        },
      },
    ],
    [canUpdate, canSetOwner, currentUserId, isUpdating, mutateMember],
  );

  const transferText = owner
    ? `${pending ? fullName(pending.member) : ''} will get full access to the school. ${fullName(owner)} stops being the owner and ${owner.roles.length === 0 ? 'loses access, because they have no roles' : 'keeps only their assigned roles'}.`
    : `${pending ? fullName(pending.member) : ''} will get full access to the school.`;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base">Members</CardTitle>
            {ownerQuery.isSuccess && (
              <p className="mt-1 text-sm text-muted-foreground">
                {owner ? `Owner: ${fullName(owner)}` : 'This school has no owner yet.'}
              </p>
            )}
          </div>
          <div className="flex gap-2">
            {canSetOwner && ownerQuery.isSuccess && !owner && (
              <Button variant="outline" size="sm" onClick={() => setForm({ type: 'owner' })}>
                <Crown className="mr-1 size-4" /> Assign Owner
              </Button>
            )}
            {canAdd && (
              <Button size="sm" onClick={() => setForm({ type: 'add' })}>
                <Plus className="mr-1 size-4" /> Add Member
              </Button>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent>
        <DataTable
          columns={columns}
          data={members.data?.data ?? []}
          totalCount={members.data?.meta.totalCount ?? 0}
          page={page}
          limit={limit}
          onPageChange={setPage}
          onLimitChange={(value) => { setLimit(value); setPage(1); }}
          searchValue={search}
          onSearchChange={(value) => { setSearch(value); setPage(1); }}
          searchPlaceholder="Search by name, email or mobile..."
          isLoading={members.isLoading}
          emptyMessage={members.isError ? 'Could not load members.' : 'No members found.'}
        />
      </CardContent>

      <Sheet open={!!form} onOpenChange={(open) => { if (!open) setForm(null); }}>
        <SheetContent side="right" className="overflow-y-auto sm:max-w-md">
          {form && (
            <>
              <SheetHeader>
                <SheetTitle>
                  {FORM_TEXT[form.type].title}
                  {form.type === 'roles' && `: ${fullName(form.member)}`}
                </SheetTitle>
                <SheetDescription>{FORM_TEXT[form.type].description}</SheetDescription>
              </SheetHeader>
              <MemberForm
                key={form.type === 'roles' ? form.member.id : form.type}
                schoolId={schoolId}
                mode={form}
                isSubmitting={addMember.isPending || isUpdating || setOwner.isPending}
                onSubmit={handleSubmit}
              />
            </>
          )}
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={!!pending}
        onOpenChange={(open) => { if (!open) setPending(null); }}
        title={pending?.type === 'transfer' ? (owner ? 'Transfer Ownership' : 'Assign Owner') : 'Deactivate Member'}
        description={
          pending?.type === 'transfer'
            ? transferText
            : `${pending ? fullName(pending.member) : ''} will lose access to this school. You can reactivate them later.`
        }
        confirmLabel={pending?.type === 'transfer' ? 'Make Owner' : 'Deactivate'}
        variant={pending?.type === 'transfer' ? 'default' : 'destructive'}
        onConfirm={handleConfirm}
      />
    </Card>
  );
}
