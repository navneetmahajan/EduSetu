'use client';

import { useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { PageHeader } from '@/components/molecules/PageHeader';
import { FormField } from '@/components/molecules/FormField';
import { FormSelect } from '@/components/molecules/FormSelect';
import { FormSection } from '@/components/molecules/FormSection';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useTeacher, useUpdateTeacher } from '@/hooks/useTeachers';
import { useUsers } from '@/hooks/useUsers';
import { updateTeacherSchema, type CreateTeacherFormData } from '@/lib/validators/teacher';

const GENDER_OPTIONS = [
  { value: 'MALE', label: 'Male' },
  { value: 'FEMALE', label: 'Female' },
  { value: 'OTHER', label: 'Other' },
];

const TYPE_OPTIONS = [
  { value: 'PGT', label: 'PGT — Post Graduate Teacher' },
  { value: 'TGT', label: 'TGT — Trained Graduate Teacher' },
  { value: 'NTT', label: 'NTT — Nursery Teacher Training' },
];

export default function EditTeacherPage() {
  const router = useRouter();
  const params = useParams();
  const id = Number(params.id);

  const { data: teacher, isLoading } = useTeacher(id);
  const { data: users } = useUsers();
  const updateTeacher = useUpdateTeacher();

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateTeacherFormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(updateTeacherSchema) as any,
  });

  // Pre-fill form when teacher data loads
  useEffect(() => {
    if (teacher) {
      reset({
        user_id: teacher.user_id,
        first_name: teacher.first_name,
        middle_name: teacher.middle_name ?? '',
        last_name: teacher.last_name,
        gender: teacher.gender,
        type: teacher.type,
        department: teacher.department,
        qualification: teacher.qualification ?? '',
        joining_date: teacher.joining_date
          ? teacher.joining_date.split('T')[0]
          : '',
        address: {
          street: teacher.address?.street ?? '',
          landmark: teacher.address?.landmark ?? '',
          city: teacher.address?.city ?? '',
          state: teacher.address?.state ?? '',
          pincode: teacher.address?.pincode ?? '',
          country: teacher.address?.country ?? 'India',
        },
      });
    }
  }, [teacher, reset]);

  const userOptions = (users ?? []).map((u) => ({
    value: String(u.id),
    label: `${u.first_name} ${u.last_name} (${u.email})`,
  }));

  const onSubmit = (data: CreateTeacherFormData) => {
    updateTeacher.mutate(
      { id, data },
      { onSuccess: () => router.push(`/teachers/${id}`) },
    );
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-48 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  }

  if (!teacher) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <p className="text-lg font-medium text-foreground">Teacher not found</p>
        <p className="mt-1 text-sm text-muted-foreground">The teacher you are trying to edit does not exist.</p>
        <Button className="mt-4" variant="outline" onClick={() => router.push('/teachers')}>
          Back to Teachers
        </Button>
      </div>
    );
  }

  const fullName = `${teacher.first_name} ${teacher.last_name}`;

  return (
    <div>
      <PageHeader
        title={`Edit ${fullName}`}
        breadcrumbs={[
          { label: 'Teachers', href: '/teachers' },
          { label: fullName, href: `/teachers/${id}` },
          { label: 'Edit' },
        ]}
      />

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Section 1: Link User */}
        <FormSection title="Link User">
          <div className="sm:col-span-2">
            <Controller
              name="user_id"
              control={control}
              render={({ field }) => (
                <FormSelect
                  label="User Account"
                  name="user_id"
                  required
                  value={field.value ? String(field.value) : ''}
                  onChange={(val) => field.onChange(Number(val))}
                  options={userOptions}
                  placeholder="Select a user account..."
                  error={errors.user_id?.message}
                />
              )}
            />
          </div>
        </FormSection>

        {/* Section 2: Personal Information */}
        <FormSection title="Personal Information">
          <FormField
            label="First Name"
            required
            registration={register('first_name')}
            placeholder="e.g. Priya"
            error={errors.first_name?.message}
          />
          <FormField
            label="Last Name"
            required
            registration={register('last_name')}
            placeholder="e.g. Sharma"
            error={errors.last_name?.message}
          />
          <FormField
            label="Middle Name"
            registration={register('middle_name')}
            placeholder="e.g. Kumar"
            error={errors.middle_name?.message}
          />
          <Controller
            name="gender"
            control={control}
            render={({ field }) => (
              <FormSelect
                label="Gender"
                name="gender"
                required
                value={field.value ?? ''}
                onChange={field.onChange}
                options={GENDER_OPTIONS}
                placeholder="Select gender..."
                error={errors.gender?.message}
              />
            )}
          />
          <FormField
            label="Joining Date"
            registration={register('joining_date')}
            type="date"
            error={errors.joining_date?.message}
          />
        </FormSection>

        {/* Section 3: Professional Details */}
        <FormSection title="Professional Details">
          <Controller
            name="type"
            control={control}
            render={({ field }) => (
              <FormSelect
                label="Teacher Type"
                name="type"
                required
                value={field.value ?? ''}
                onChange={field.onChange}
                options={TYPE_OPTIONS}
                placeholder="Select teacher type..."
                error={errors.type?.message}
              />
            )}
          />
          <FormField
            label="Department"
            required
            registration={register('department')}
            placeholder="e.g. Mathematics"
            error={errors.department?.message}
          />
          <FormField
            label="Qualification"
            registration={register('qualification')}
            placeholder="e.g. M.Sc, B.Ed"
            error={errors.qualification?.message}
          />
        </FormSection>

        {/* Section 4: Address */}
        <FormSection title="Address">
          <FormField
            label="Street"
            registration={register('address.street')}
            placeholder="e.g. 12, MG Road"
            error={errors.address?.street?.message}
          />
          <FormField
            label="Landmark"
            registration={register('address.landmark')}
            placeholder="e.g. Near City Mall"
            error={errors.address?.landmark?.message}
          />
          <FormField
            label="City"
            required
            registration={register('address.city')}
            placeholder="e.g. Bengaluru"
            error={errors.address?.city?.message}
          />
          <FormField
            label="State"
            required
            registration={register('address.state')}
            placeholder="e.g. Karnataka"
            error={errors.address?.state?.message}
          />
          <FormField
            label="Pincode"
            required
            registration={register('address.pincode')}
            placeholder="e.g. 560001"
            error={errors.address?.pincode?.message}
          />
          <FormField
            label="Country"
            registration={register('address.country')}
            placeholder="e.g. India"
            error={errors.address?.country?.message}
          />
        </FormSection>

        {/* Form Actions */}
        <div className="flex items-center justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push(`/teachers/${id}`)}
            disabled={isSubmitting || updateTeacher.isPending}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting || updateTeacher.isPending}>
            {updateTeacher.isPending ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </form>
    </div>
  );
}
