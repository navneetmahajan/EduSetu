'use client';

import { useRouter } from 'next/navigation';
import { useForm, useFieldArray, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, Trash2 } from 'lucide-react';

import { PageHeader } from '@/components/molecules/PageHeader';
import { FormField } from '@/components/molecules/FormField';
import { FormSection } from '@/components/molecules/FormSection';
import { Button } from '@/components/ui/button';
import { useCreateTimetable } from '@/hooks/useTimetable';
import type { DayOfWeek } from '@/lib/api/timetable';

// ─── Constants ───────────────────────────────────────────────────────────────

const DAYS: { value: DayOfWeek; label: string }[] = [
  { value: 'MONDAY', label: 'Mon' },
  { value: 'TUESDAY', label: 'Tue' },
  { value: 'WEDNESDAY', label: 'Wed' },
  { value: 'THURSDAY', label: 'Thu' },
  { value: 'FRIDAY', label: 'Fri' },
  { value: 'SATURDAY', label: 'Sat' },
  { value: 'SUNDAY', label: 'Sun' },
];

const CURRENT_YEAR = new Date().getFullYear();
const ACADEMIC_YEAR_PLACEHOLDER = `${CURRENT_YEAR}-${CURRENT_YEAR + 1}`;

// ─── Zod Schema ───────────────────────────────────────────────────────────────

const periodSchema = z.object({
  period_number: z.coerce.number().int().positive(),
  start_time: z.string().min(1, { message: 'Start time is required' }),
  end_time: z.string().min(1, { message: 'End time is required' }),
  is_break: z.boolean(),
  label: z.string().optional(),
});

const timetableSchema = z.object({
  name: z.string().min(1, { message: 'Name is required' }),
  academic_year: z.string().regex(/^\d{4}-\d{4}$/, { message: 'Format: YYYY-YYYY' }),
  working_days: z
    .array(z.enum(['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY']))
    .min(1, { message: 'Select at least one working day' }),
  periods: z
    .array(periodSchema)
    .min(1, { message: 'Add at least one period' }),
});

type TimetableFormData = z.infer<typeof timetableSchema>;

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function NewTimetablePage() {
  const router = useRouter();
  const createTimetable = useCreateTimetable();

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<TimetableFormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(timetableSchema) as any,
    defaultValues: {
      working_days: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'],
      periods: [
        { period_number: 1, start_time: '08:00', end_time: '08:45', is_break: false, label: '' },
      ],
    },
  });

  const {
    fields: periodFields,
    append: appendPeriod,
    remove: removePeriod,
  } = useFieldArray({ control, name: 'periods' });

  function onSubmit(data: TimetableFormData) {
    createTimetable.mutate(data, {
      onSuccess: () => router.push('/timetable'),
    });
  }

  const isPending = isSubmitting || createTimetable.isPending;

  return (
    <div className="space-y-6">
      <PageHeader
        title="New Timetable"
        description="Create a new school timetable with periods and working days."
        breadcrumbs={[
          { label: 'Timetable', href: '/timetable' },
          { label: 'New' },
        ]}
      />

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* ── Timetable Info ── */}
        <FormSection title="Timetable Info">
          <FormField
            label="Name"
            required
            registration={register('name')}
            placeholder="e.g. 2024-2025 Main Timetable"
            error={errors.name?.message}
          />
          <FormField
            label="Academic Year"
            required
            registration={register('academic_year')}
            placeholder={ACADEMIC_YEAR_PLACEHOLDER}
            error={errors.academic_year?.message}
          />
        </FormSection>

        {/* ── Working Days ── */}
        <div className="rounded-xl border border-border bg-card shadow-sm">
          <div className="border-b border-border px-6 py-4">
            <h2 className="text-base font-semibold">Working Days</h2>
            {errors.working_days?.message && (
              <p className="mt-1 text-xs text-destructive">{errors.working_days.message}</p>
            )}
          </div>
          <div className="px-6 py-5">
            <Controller
              name="working_days"
              control={control}
              render={({ field }) => (
                <div className="flex flex-wrap gap-3">
                  {DAYS.map((day) => {
                    const isSelected = (field.value ?? []).includes(day.value);
                    return (
                      <button
                        key={day.value}
                        type="button"
                        onClick={() => {
                          const current = field.value ?? [];
                          if (isSelected) {
                            field.onChange(current.filter((d) => d !== day.value));
                          } else {
                            field.onChange([...current, day.value]);
                          }
                        }}
                        className={[
                          'inline-flex h-9 min-w-[4rem] items-center justify-center rounded-lg border px-3 text-sm font-medium transition-colors',
                          isSelected
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-input bg-background text-foreground hover:bg-muted',
                        ].join(' ')}
                      >
                        {day.label}
                      </button>
                    );
                  })}
                </div>
              )}
            />
          </div>
        </div>

        {/* ── Periods ── */}
        <div className="rounded-xl border border-border bg-card shadow-sm">
          <div className="flex items-center justify-between border-b border-border px-6 py-4">
            <h2 className="text-base font-semibold">Periods</h2>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                appendPeriod({
                  period_number: periodFields.length + 1,
                  start_time: '',
                  end_time: '',
                  is_break: false,
                  label: '',
                })
              }
            >
              <Plus className="mr-1.5 size-3.5" />
              Add Period
            </Button>
          </div>

          <div className="divide-y divide-border">
            {periodFields.map((field, index) => (
              <div key={field.id} className="flex flex-wrap items-start gap-4 px-6 py-4">
                {/* Period number (auto, read-only display) */}
                <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-muted text-sm font-semibold text-muted-foreground">
                  {index + 1}
                  <input type="hidden" {...register(`periods.${index}.period_number`)} value={index + 1} />
                </div>

                {/* Start time */}
                <div className="w-36">
                  <FormField
                    label={index === 0 ? 'Start Time' : ''}
                    required={index === 0}
                    type="time"
                    registration={register(`periods.${index}.start_time`)}
                    error={errors.periods?.[index]?.start_time?.message}
                  />
                </div>

                {/* End time */}
                <div className="w-36">
                  <FormField
                    label={index === 0 ? 'End Time' : ''}
                    required={index === 0}
                    type="time"
                    registration={register(`periods.${index}.end_time`)}
                    error={errors.periods?.[index]?.end_time?.message}
                  />
                </div>

                {/* Label (optional) */}
                <div className="flex-1 min-w-[140px]">
                  <FormField
                    label={index === 0 ? 'Label (optional)' : ''}
                    registration={register(`periods.${index}.label`)}
                    placeholder="e.g. Lunch Break"
                    error={errors.periods?.[index]?.label?.message}
                  />
                </div>

                {/* Is Break checkbox */}
                <div className={index === 0 ? 'mt-6 flex items-center gap-2' : 'mt-2 flex items-center gap-2'}>
                  <input
                    type="checkbox"
                    id={`period-break-${index}`}
                    {...register(`periods.${index}.is_break`)}
                    className="h-4 w-4 rounded border-input accent-primary"
                  />
                  <label
                    htmlFor={`period-break-${index}`}
                    className="text-sm text-muted-foreground"
                  >
                    Break
                  </label>
                </div>

                {/* Remove */}
                <div className={index === 0 ? 'mt-6' : 'mt-0'}>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="text-destructive hover:text-destructive"
                    onClick={() => removePeriod(index)}
                    disabled={periodFields.length === 1}
                    title="Remove period"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>

          {errors.periods?.message && (
            <p className="px-6 pb-4 text-xs text-destructive">{errors.periods.message}</p>
          )}
        </div>

        {/* ── Actions ── */}
        <div className="flex items-center justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push('/timetable')}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending ? 'Creating...' : 'Create Timetable'}
          </Button>
        </div>
      </form>
    </div>
  );
}
