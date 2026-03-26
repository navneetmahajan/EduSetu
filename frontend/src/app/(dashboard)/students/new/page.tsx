'use client';

import { useRouter } from 'next/navigation';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { PageHeader } from '@/components/molecules/PageHeader';
import { FormField } from '@/components/molecules/FormField';
import { FormSelect } from '@/components/molecules/FormSelect';
import { FormSection } from '@/components/molecules/FormSection';
import { Button } from '@/components/ui/button';
import { useCreateStudent } from '@/hooks/useStudents';
import { useAllClassrooms } from '@/hooks/useClassrooms';
import { createStudentSchema, type CreateStudentFormData } from '@/lib/validators/student';

const GENDER_OPTIONS = [
  { value: 'MALE', label: 'Male' },
  { value: 'FEMALE', label: 'Female' },
  { value: 'OTHER', label: 'Other' },
];

const BLOOD_GROUP_OPTIONS = [
  { value: 'A+', label: 'A+' },
  { value: 'A-', label: 'A-' },
  { value: 'B+', label: 'B+' },
  { value: 'B-', label: 'B-' },
  { value: 'AB+', label: 'AB+' },
  { value: 'AB-', label: 'AB-' },
  { value: 'O+', label: 'O+' },
  { value: 'O-', label: 'O-' },
];

export default function NewStudentPage() {
  const router = useRouter();
  const createStudent = useCreateStudent();
  const { data: classroomsData } = useAllClassrooms();

  const classroomOptions = (classroomsData?.data ?? []).map((c) => ({
    value: String(c.id),
    label: `${c.name} ${c.section}`,
  }));

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CreateStudentFormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(createStudentSchema) as any,
    defaultValues: {
      address: { country: 'India' },
    },
  });

  function onSubmit(data: CreateStudentFormData) {
    createStudent.mutate(data, {
      onSuccess: () => router.push('/students'),
    });
  }

  const isPending = isSubmitting || createStudent.isPending;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Add New Student"
        description="Fill in the details below to enrol a new student."
        breadcrumbs={[
          { label: 'Students', href: '/students' },
          { label: 'Add New Student' },
        ]}
      />

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* ── Personal Information ── */}
        <FormSection title="Personal Information">
          <FormField
            label="First Name"
            required
            registration={register('first_name')}
            placeholder="e.g. Arjun"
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
                required
                name="gender"
                value={field.value}
                onChange={field.onChange}
                options={GENDER_OPTIONS}
                placeholder="Select gender"
                error={errors.gender?.message}
              />
            )}
          />
          <FormField
            label="Date of Birth"
            required
            type="date"
            registration={register('date_of_birth')}
            error={errors.date_of_birth?.message}
          />
          <Controller
            name="blood_group"
            control={control}
            render={({ field }) => (
              <FormSelect
                label="Blood Group"
                name="blood_group"
                value={field.value ?? ''}
                onChange={field.onChange}
                options={BLOOD_GROUP_OPTIONS}
                placeholder="Select blood group"
                error={errors.blood_group?.message}
              />
            )}
          />
        </FormSection>

        {/* ── Academic Details ── */}
        <FormSection title="Academic Details">
          <Controller
            name="classroom_id"
            control={control}
            render={({ field }) => (
              <FormSelect
                label="Classroom"
                required
                name="classroom_id"
                value={field.value ? String(field.value) : ''}
                onChange={(val) => field.onChange(val ? Number(val) : undefined)}
                options={classroomOptions}
                placeholder="Select classroom"
                error={errors.classroom_id?.message}
              />
            )}
          />
          <FormField
            label="Admission Number"
            required
            registration={register('admission_number')}
            placeholder="e.g. 2024-001"
            error={errors.admission_number?.message}
          />
          <FormField
            label="Bus ID"
            type="number"
            registration={register('bus_id')}
            placeholder="Optional bus assignment"
            error={errors.bus_id?.message}
          />
          <FormField
            label="Admission Date"
            type="date"
            registration={register('admission_date')}
            error={errors.admission_date?.message}
          />
          <FormField
            label="Joining Date"
            type="date"
            registration={register('joining_date')}
            error={errors.joining_date?.message}
          />
        </FormSection>

        {/* ── Address ── */}
        <FormSection title="Address">
          <FormField
            label="Street"
            registration={register('address.street')}
            placeholder="e.g. 12 MG Road"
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

        {/* ── Actions ── */}
        <div className="flex items-center justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push('/students')}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending ? 'Saving...' : 'Add Student'}
          </Button>
        </div>
      </form>
    </div>
  );
}
