import { z } from 'zod';

export const createSchema = z.object({
    assignment_id: z.coerce.number().int().positive(),
    installment_id: z.coerce.number().int().positive(),
    amount_paid: z.coerce.number().positive("Amount must be positive"),
    payment_date: z.coerce.date({ message: "Payment date must be a valid date" }),
    payment_mode: z.enum(['CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE', 'OTHER']),
    receipt_number: z.string().trim().optional(),
    remarks: z.string().trim().optional(),
});

export const updateSchema = z.object({
    amount_paid: z.coerce.number().positive().optional(),
    payment_date: z.coerce.date().optional(),
    payment_mode: z.enum(['CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE', 'OTHER']).optional(),
    receipt_number: z.string().trim().optional(),
    remarks: z.string().trim().optional(),
});

export const listSchema = z.object({
    student_id: z.coerce.number().int().positive().optional(),
    assignment_id: z.coerce.number().int().positive().optional(),
    installment_id: z.coerce.number().int().positive().optional(),
    from_date: z.coerce.date().optional(),
    to_date: z.coerce.date().optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().optional(),
});
