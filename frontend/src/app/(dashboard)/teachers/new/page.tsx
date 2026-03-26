'use client';

import { useRouter } from 'next/navigation';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { PageHeader } from '@/components/molecules/PageHeader';
import { FormField } from '@/components/molecules/FormField';
import { FormSelect } from '@/components/molecules/FormSelect';
import { FormSection } from '@/components/molecules/FormSection';
import { Button } from '@/components/ui/button';
import { useCreateTeacher } from '@/hooks/useTeachers';
import { useUsers } from '@/hooks/useUsers';
import { createTeacherSchema, type CreateTeacherFormData } from '@/lib/validators/teacher';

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

export default function NewTeacherPage() {
  const router = useRouter();
  const createTeacher = useCreateTeacher();
  const { data: users } = useUsers();

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<CreateTeacherFormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(createTeacherSchema) as any,
    defaultValues: {
      address: { country: 'India' },
    },
  });

  const userOptions = (users ?? []).map((u) => ({
    value: String(u.id),
    label: `${u.first_name} ${u.last_name} (${u.email})`,
  }));

  const onSubmit = (data: CreateTeacherFormData) => {
    createTeacher.mutate(data, {
      onSuccess: () => router.push('/teachers'),
    });
  };

  return (
    <div>
      <PageHeader
        title="Add New Teacher"
        breadcrumbs={[
          { label: 'Teachers', href: '/teachers' },
          { label: 'Add New Teacher' },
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
            onClick={() => router.push('/teachers')}
            disabled={isSubmitting || createTeacher.isPending}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting || createTeacher.isPending}>
            {createTeacher.isPending ? 'Creating...' : 'Create Teacher'}
          </Button>
        </div>
      </form>
    </div>
  );
}
