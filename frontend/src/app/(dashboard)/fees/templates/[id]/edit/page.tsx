'use client';

import { useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, Trash2 } from 'lucide-react';

import { PageHeader } from '@/components/molecules/PageHeader';
import { FormField } from '@/components/molecules/FormField';
import { FormSection } from '@/components/molecules/FormSection';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useFeeTemplate, useUpdateFeeTemplate } from '@/hooks/useFeeTemplates';

// ─── Zod Schema ───────────────────────────────────────────────────────────────

const templateSchema = z.object({
  name: z.string().min(1, { message: 'Name is required' }),
  academic_year: z.string().regex(/^\d{4}-\d{4}$/, { message: 'Format: YYYY-YYYY' }),
  description: z.string().optional(),
  components: z.array(z.object({
    name: z.string().min(1, { message: 'Component name required' }),
    amount: z.coerce.number({ message: 'Amount required' }).positive({ message: 'Must be positive' }),
  })).min(1, { message: 'At least one component required' }),
  installments: z.array(z.object({
    label: z.string().min(1, { message: 'Label required' }),
    due_date: z.string().min(1, { message: 'Due date required' }),
  })).min(1, { message: 'At least one installment required' }),
});

type TemplateFormData = z.infer<typeof templateSchema>;

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function EditFeeTemplatePage() {
  const params = useParams();
  const router = useRouter();
  const templateId = Number(params.id);

  const { data: template, isLoading } = useFeeTemplate(templateId);
  const updateFeeTemplate = useUpdateFeeTemplate();

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<TemplateFormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(templateSchema) as any,
    defaultValues: {
      components: [{ name: '', amount: 0 }],
      installments: [{ label: '', due_date: '' }],
    },
  });

  const {
    fields: componentFields,
    append: appendComponent,
    remove: removeComponent,
  } = useFieldArray({ control, name: 'components' });

  const {
    fields: installmentFields,
    append: appendInstallment,
    remove: removeInstallment,
  } = useFieldArray({ control, name: 'installments' });

  // Pre-fill form when template data loads
  useEffect(() => {
    if (!template) return;
    reset({
      name: template.name,
      academic_year: template.academic_year,
      description: template.description ?? '',
      components: (template.components ?? []).map((c) => ({
        name: c.name,
        amount: c.amount,
      })),
      installments: (template.installments ?? []).map((i) => ({
        label: i.label,
        due_date: i.due_date ? i.due_date.slice(0, 10) : '',
      })),
    });
  }, [template, reset]);

  function onSubmit(data: TemplateFormData) {
    updateFeeTemplate.mutate(
      { id: templateId, data },
      { onSuccess: () => router.push(`/fees/templates/${templateId}`) },
    );
  }

  const isPending = isSubmitting || updateFeeTemplate.isPending;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-4 w-56" />
          <Skeleton className="h-8 w-64" />
        </div>
        <Skeleton className="h-48 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  }

  if (!template) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <h2 className="text-lg font-semibold">Template not found</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          This fee template may have been deleted.
        </p>
        <Button className="mt-4" variant="outline" onClick={() => router.push('/fees/templates')}>
          Back to Fee Templates
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Edit Fee Template"
        breadcrumbs={[
          { label: 'Fee Templates', href: '/fees/templates' },
          { label: template.name, href: `/fees/templates/${templateId}` },
          { label: 'Edit' },
        ]}
      />

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* ── Template Details ── */}
        <FormSection title="Template Details">
          <FormField
            label="Name"
            required
            registration={register('name')}
            placeholder="e.g. Annual Fee 2024-2025"
            error={errors.name?.message}
          />
          <FormField
            label="Academic Year"
            required
            registration={register('academic_year')}
            placeholder="2024-2025"
            error={errors.academic_year?.message}
          />
          {/* Description spans full width */}
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-sm font-medium text-foreground">
              Description
            </label>
            <textarea
              {...register('description')}
              rows={3}
              placeholder="Optional description for this fee template..."
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-0 disabled:cursor-not-allowed disabled:opacity-50 resize-none"
            />
            {errors.description?.message && (
              <p className="mt-1 text-xs text-destructive">{errors.description.message}</p>
            )}
          </div>
        </FormSection>

        {/* ── Fee Components ── */}
        <div className="rounded-xl border border-border bg-card shadow-sm">
          <div className="flex items-center justify-between border-b border-border px-6 py-4">
            <h2 className="text-base font-semibold">Fee Components</h2>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => appendComponent({ name: '', amount: 0 })}
            >
              <Plus className="mr-1.5 size-3.5" />
              Add Component
            </Button>
          </div>

          <div className="divide-y divide-border">
            {componentFields.map((field, index) => (
              <div key={field.id} className="flex items-start gap-4 px-6 py-4">
                <div className="flex-1">
                  <FormField
                    label={index === 0 ? 'Component Name' : ''}
                    required={index === 0}
                    registration={register(`components.${index}.name`)}
                    placeholder="e.g. Tuition Fee"
                    error={errors.components?.[index]?.name?.message}
                  />
                </div>
                <div className="w-40">
                  <FormField
                    label={index === 0 ? 'Amount (₹)' : ''}
                    required={index === 0}
                    type="number"
                    registration={register(`components.${index}.amount`)}
                    placeholder="0"
                    error={errors.components?.[index]?.amount?.message}
                  />
                </div>
                <div className={index === 0 ? 'mt-6' : 'mt-0'}>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="text-destructive hover:text-destructive"
                    onClick={() => removeComponent(index)}
                    disabled={componentFields.length === 1}
                    title="Remove component"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>

          {errors.components?.message && (
            <p className="px-6 pb-4 text-xs text-destructive">{errors.components.message}</p>
          )}
        </div>

        {/* ── Installments ── */}
        <div className="rounded-xl border border-border bg-card shadow-sm">
          <div className="flex items-center justify-between border-b border-border px-6 py-4">
            <h2 className="text-base font-semibold">Installments</h2>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => appendInstallment({ label: '', due_date: '' })}
            >
              <Plus className="mr-1.5 size-3.5" />
              Add Installment
            </Button>
          </div>

          <div className="divide-y divide-border">
            {installmentFields.map((field, index) => (
              <div key={field.id} className="flex items-start gap-4 px-6 py-4">
                <div className="flex-1">
                  <FormField
                    label={index === 0 ? 'Label' : ''}
                    required={index === 0}
                    registration={register(`installments.${index}.label`)}
                    placeholder="e.g. First Installment"
                    error={errors.installments?.[index]?.label?.message}
                  />
                </div>
                <div className="w-52">
                  <FormField
                    label={index === 0 ? 'Due Date' : ''}
                    required={index === 0}
                    type="date"
                    registration={register(`installments.${index}.due_date`)}
                    error={errors.installments?.[index]?.due_date?.message}
                  />
                </div>
                <div className={index === 0 ? 'mt-6' : 'mt-0'}>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="text-destructive hover:text-destructive"
                    onClick={() => removeInstallment(index)}
                    disabled={installmentFields.length === 1}
                    title="Remove installment"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>

          {errors.installments?.message && (
            <p className="px-6 pb-4 text-xs text-destructive">{errors.installments.message}</p>
          )}
        </div>

        {/* ── Actions ── */}
        <div className="flex items-center justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push(`/fees/templates/${templateId}`)}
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
