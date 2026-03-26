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
import { useStudent, useUpdateStudent } from '@/hooks/useStudents';
import { useAllClassrooms } from '@/hooks/useClassrooms';
import { updateStudentSchema, type UpdateStudentFormData } from '@/lib/validators/student';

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

export default function EditStudentPage() {
  const params = useParams();
  const router = useRouter();
  const studentId = Number(params.id);

  const { data: student, isLoading } = useStudent(studentId);
  const { data: classroomsData } = useAllClassrooms();
  const updateStudent = useUpdateStudent();

  const classroomOptions = (classroomsData?.data ?? []).map((c) => ({
    value: String(c.id),
    label: `${c.name} ${c.section}`,
  }));

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<UpdateStudentFormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(updateStudentSchema) as any,
  });

  // Pre-fill form when student data loads
  useEffect(() => {
    if (!student) return;
    reset({
      first_name: student.first_name,
      last_name: student.last_name,
      middle_name: student.middle_name ?? '',
      gender: student.gender,
      date_of_birth: student.date_of_birth ? student.date_of_birth.slice(0, 10) : '',
      blood_group: student.blood_group ?? '',
      classroom_id: student.classroom_id,
      admission_number: student.admission_number,
      bus_id: student.bus_id ?? undefined,
      admission_date: student.admission_date ? student.admission_date.slice(0, 10) : '',
      joining_date: student.joining_date ? student.joining_date.slice(0, 10) : '',
      address: student.address
        ? {
            street: student.address.street ?? '',
            landmark: student.address.landmark ?? '',
            city: student.address.city,
            state: student.address.state,
            pincode: student.address.pincode,
            country: student.address.country,
          }
        : { city: '', state: '', pincode: '', country: 'India' },
    });
  }, [student, reset]);

  function onSubmit(data: UpdateStudentFormData) {
    updateStudent.mutate(
      { id: studentId, data },
      { onSuccess: () => router.push(`/students/${studentId}`) }
    );
  }

  const isPending = isSubmitting || updateStudent.isPending;

  const fullName = student
    ? `${student.first_name} ${student.last_name}`
    : 'Student';

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-4 w-56" />
          <Skeleton className="h-8 w-48" />
        </div>
        <Skeleton className="h-64 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (!student) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <h2 className="text-lg font-semibold">Student not found</h2>
        <p className="mt-1 text-sm text-muted-foreground">This student may have been deleted.</p>
        <Button className="mt-4" variant="outline" onClick={() => router.push('/students')}>
          Back to Students
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Edit Student"
        description={`Updating record for ${fullName}`}
        breadcrumbs={[
          { label: 'Students', href: '/students' },
          { label: fullName, href: `/students/${studentId}` },
          { label: 'Edit' },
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
                value={field.value ?? ''}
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
            onClick={() => router.push(`/students/${studentId}`)}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </form>
    </div>
  );
}
