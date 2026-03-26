'use client';

import { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CreditCard, Calendar, Users } from 'lucide-react';

import { PageHeader } from '@/components/molecules/PageHeader';
import { FormField } from '@/components/molecules/FormField';
import { FormSelect } from '@/components/molecules/FormSelect';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useFeeAssignments } from '@/hooks/useFeeAssignments';
import { useCreateFeePayment } from '@/hooks/useFeePayments';
import { useAllClassrooms } from '@/hooks/useClassrooms';
import { useStudents } from '@/hooks/useStudents';
import { usePermission } from '@/hooks/usePermission';
import { PERMISSIONS } from '@/lib/permissions';
import type { FeeAssignment } from '@/lib/api/feeAssignments';
import type { FeeInstallment } from '@/lib/api/feeTemplates';
import type { PaymentMode } from '@/lib/api/feePayments';

// ─── Schema ──────────────────────────────────────────────────────────────────

const paymentSchema = z.object({
  amount_paid: z.coerce
    .number({ message: 'Amount required' })
    .positive({ message: 'Must be positive' }),
  payment_date: z.string().min(1, { message: 'Date required' }),
  payment_mode: z.enum(['CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE', 'OTHER'], {
    message: 'Select mode',
  }),
  receipt_number: z.string().optional(),
  remarks: z.string().optional(),
});

type PaymentFormData = z.infer<typeof paymentSchema>;

// ─── Constants ────────────────────────────────────────────────────────────────

const PAYMENT_MODE_OPTIONS: { value: PaymentMode; label: string }[] = [
  { value: 'CASH', label: 'Cash' },
  { value: 'UPI', label: 'UPI' },
  { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
  { value: 'CHEQUE', label: 'Cheque' },
  { value: 'OTHER', label: 'Other' },
];

function todayIso(): string {
  return new Date().toISOString().split('T')[0];
}

// ─── Installment Status Badge ─────────────────────────────────────────────────

type InstallmentStatus = 'PAID' | 'PARTIAL' | 'OVERDUE' | 'PENDING';

function getInstallmentStatus(
  installment: FeeInstallment,
  amountPaid: number,
  componentTotal: number,
): InstallmentStatus {
  if (amountPaid >= componentTotal) return 'PAID';
  if (amountPaid > 0) return 'PARTIAL';
  const due = new Date(installment.due_date);
  if (due < new Date()) return 'OVERDUE';
  return 'PENDING';
}

const STATUS_STYLES: Record<InstallmentStatus, string> = {
  PAID: 'bg-green-100 text-green-700',
  PARTIAL: 'bg-yellow-100 text-yellow-700',
  OVERDUE: 'bg-red-100 text-red-700',
  PENDING: 'bg-muted text-muted-foreground',
};

// ─── Payment Form ─────────────────────────────────────────────────────────────

interface PaymentFormProps {
  assignmentId: number;
  installmentId: number;
  onSuccess: () => void;
  onCancel: () => void;
}

function PaymentForm({ assignmentId, installmentId, onSuccess, onCancel }: PaymentFormProps) {
  const createPayment = useCreateFeePayment();

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<PaymentFormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(paymentSchema) as any,
    defaultValues: {
      payment_date: todayIso(),
      payment_mode: 'CASH',
    },
  });

  function onSubmit(data: PaymentFormData) {
    createPayment.mutate(
      {
        assignment_id: assignmentId,
        installment_id: installmentId,
        amount_paid: data.amount_paid,
        payment_date: data.payment_date,
        payment_mode: data.payment_mode as PaymentMode,
        receipt_number: data.receipt_number || undefined,
        remarks: data.remarks || undefined,
      },
      { onSuccess },
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="mt-4 space-y-4 rounded-lg border border-border bg-muted/30 p-4">
      <p className="text-sm font-semibold">Record Payment</p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField
          label="Amount Paid (₹)"
          required
          registration={register('amount_paid')}
          type="number"
          placeholder="e.g. 5000"
          error={errors.amount_paid?.message}
        />
        <FormField
          label="Payment Date"
          required
          registration={register('payment_date')}
          type="date"
          error={errors.payment_date?.message}
        />
        <Controller
          name="payment_mode"
          control={control}
          render={({ field }) => (
            <FormSelect
              label="Payment Mode"
              name="payment_mode"
              required
              value={field.value ?? ''}
              onChange={field.onChange}
              options={PAYMENT_MODE_OPTIONS}
              placeholder="Select mode..."
              error={errors.payment_mode?.message}
            />
          )}
        />
        <FormField
          label="Receipt Number"
          registration={register('receipt_number')}
          placeholder="Optional"
          error={errors.receipt_number?.message}
        />
        <div className="sm:col-span-2">
          <FormField
            label="Remarks"
            registration={register('remarks')}
            placeholder="Optional notes..."
            error={errors.remarks?.message}
          />
        </div>
      </div>
      <div className="flex items-center justify-end gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={createPayment.isPending}>
          {createPayment.isPending ? 'Saving...' : 'Record Payment'}
        </Button>
      </div>
    </form>
  );
}

// ─── Assignment Card ──────────────────────────────────────────────────────────

interface AssignmentCardProps {
  assignment: FeeAssignment;
}

function AssignmentCard({ assignment }: AssignmentCardProps) {
  const { can } = usePermission();
  const [activeInstallmentId, setActiveInstallmentId] = useState<number | null>(null);

  const template = assignment.template;
  if (!template) return null;

  const componentTotal = template.components?.reduce((sum, c) => sum + (c.amount ?? 0), 0) ?? 0;
  const installments = template.installments ?? [];
  const payments = assignment.payments ?? [];

  function totalPaidForInstallment(installmentId: number): number {
    return payments
      .filter((p) => p.installment_id === installmentId)
      .reduce((sum, p) => sum + (p.amount_paid ?? 0), 0);
  }

  function handlePaySuccess() {
    setActiveInstallmentId(null);
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">{template.name}</CardTitle>
          <span className="inline-flex items-center rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-700">
            {template.academic_year}
          </span>
        </div>
        <p className="text-sm text-muted-foreground">
          Total Fee: <span className="font-semibold text-foreground">₹{componentTotal.toLocaleString('en-IN')}</span>
        </p>
      </CardHeader>

      <CardContent className="pt-0">
        {installments.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">
            No installments defined for this template.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Installment</th>
                  <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Due Date</th>
                  <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Amount</th>
                  <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Paid</th>
                  <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Status</th>
                  <th className="px-4 py-2.5 text-left font-medium text-muted-foreground"></th>
                </tr>
              </thead>
              <tbody>
                {installments.map((installment: FeeInstallment) => {
                  const paid = totalPaidForInstallment(installment.id);
                  const amountPerInstallment =
                    installments.length > 0 ? Math.round(componentTotal / installments.length) : componentTotal;
                  const status = getInstallmentStatus(installment, paid, amountPerInstallment);
                  const isActive = activeInstallmentId === installment.id;

                  return (
                    <>
                      <tr
                        key={installment.id}
                        className="border-b transition-colors hover:bg-muted/20"
                      >
                        <td className="px-4 py-2.5 font-medium">{installment.label}</td>
                        <td className="px-4 py-2.5 text-muted-foreground">
                          <span className="inline-flex items-center gap-1.5">
                            <Calendar className="size-3.5" />
                            {new Date(installment.due_date).toLocaleDateString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 tabular-nums">
                          ₹{amountPerInstallment.toLocaleString('en-IN')}
                        </td>
                        <td className="px-4 py-2.5 tabular-nums font-medium">
                          ₹{paid.toLocaleString('en-IN')}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[status]}`}
                          >
                            {status}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          {can(PERMISSIONS.FEE_PAYMENT_CREATE) && status !== 'PAID' && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setActiveInstallmentId(isActive ? null : installment.id)
                              }
                            >
                              {isActive ? 'Cancel' : 'Pay'}
                            </Button>
                          )}
                        </td>
                      </tr>
                      {isActive && (
                        <tr key={`form-${installment.id}`}>
                          <td colSpan={6} className="px-4 pb-4">
                            <PaymentForm
                              assignmentId={assignment.id}
                              installmentId={installment.id}
                              onSuccess={handlePaySuccess}
                              onCancel={() => setActiveInstallmentId(null)}
                            />
                          </td>
                        </tr>
                      )}
                    </>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function RecordPaymentPage() {
  const [classroomId, setClassroomId] = useState('');
  const [studentId, setStudentId] = useState('');

  const { data: classroomsData } = useAllClassrooms();
  const { data: studentsData, isLoading: studentsLoading } = useStudents(
    classroomId ? { classroom_id: Number(classroomId), limit: 200 } : {},
  );
  const { data: assignmentsData, isLoading: assignmentsLoading } = useFeeAssignments(
    studentId ? { student_id: Number(studentId) } : {},
  );

  const classroomOptions = (classroomsData?.data ?? []).map((c) => ({
    value: String(c.id),
    label: `${c.name} ${c.section}`,
  }));

  const studentOptions = (studentsData?.data ?? []).map((s) => ({
    value: String(s.id),
    label: `${s.first_name} ${s.last_name} (#${s.admission_number})`,
  }));

  const assignments: FeeAssignment[] = assignmentsData?.data ?? [];

  function handleClassroomChange(val: string) {
    setClassroomId(val);
    setStudentId('');
  }

  const showAssignments = !!studentId && !assignmentsLoading;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Record Payment"
        breadcrumbs={[{ label: 'Fee Payments' }]}
      />

      {/* Step 1 & 2: Cascading Selects */}
      <Card>
        <CardContent className="pt-5">
          <div className="flex flex-wrap items-end gap-4">
            <div className="min-w-[220px]">
              <FormSelect
                label="Step 1 — Select Classroom"
                name="classroom_id"
                value={classroomId}
                onChange={handleClassroomChange}
                options={classroomOptions}
                placeholder="Select classroom..."
              />
            </div>
            <div className="min-w-[280px]">
              <FormSelect
                label="Step 2 — Select Student"
                name="student_id"
                value={studentId}
                onChange={setStudentId}
                options={studentsLoading ? [] : studentOptions}
                placeholder={classroomId ? 'Select student...' : 'Select classroom first'}
                disabled={!classroomId || studentsLoading}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Step 3: Fee Assignments for selected student */}
      {studentId && assignmentsLoading && (
        <div className="space-y-4">
          {Array.from({ length: 2 }).map((_, i) => (
            <Card key={i}>
              <CardHeader>
                <Skeleton className="h-5 w-48" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-24 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {showAssignments && assignments.length === 0 && (
        <div className="rounded-lg border border-dashed border-border py-16 text-center text-sm text-muted-foreground">
          <CreditCard className="mx-auto mb-3 size-8 opacity-40" />
          No fee assignments found for this student.
        </div>
      )}

      {showAssignments && assignments.length > 0 && (
        <div className="space-y-4">
          {assignments.map((assignment) => (
            <AssignmentCard key={assignment.id} assignment={assignment} />
          ))}
        </div>
      )}

      {/* Prompt when no student selected */}
      {!studentId && (
        <div className="rounded-lg border border-dashed border-border py-16 text-center text-sm text-muted-foreground">
          <Users className="mx-auto mb-3 size-8 opacity-40" />
          Select a classroom and student above to view their fee assignments.
        </div>
      )}
    </div>
  );
}
