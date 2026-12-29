import { z } from 'zod';
import { queryBoolean } from './commonValidators.js';

const componentSchema = z.object({
    name: z.string().min(1, "Component name is required").trim(),
    amount: z.coerce.number().positive("Amount must be positive"),
});

const installmentSchema = z.object({
    label: z.string().min(1, "Installment label is required").trim(),
    due_date: z.coerce.date({ message: "Due date must be a valid date" }),
});

export const createSchema = z.object({
    name: z.string().min(1, "Template name is required").trim(),
    academic_year: z.string().regex(/^\d{4}-\d{4}$/, "Academic year must be in YYYY-YYYY format"),
    description: z.string().trim().optional(),
    components: z.array(componentSchema).min(1, "At least one fee component is required"),
    installments: z.array(installmentSchema).min(1, "At least one installment is required"),
});

export const updateSchema = z.object({
    name: z.string().min(1).trim().optional(),
    academic_year: z.string().regex(/^\d{4}-\d{4}$/).optional(),
    description: z.string().trim().optional(),
    is_active: z.boolean().optional(),
    components: z.array(componentSchema).optional(),
    installments: z.array(installmentSchema).optional(),
});

export const listSchema = z.object({
    academic_year: z.string().optional(),
    is_active: queryBoolean.optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().optional(),
});

export type CreateFeeTemplateInput = z.infer<typeof createSchema>;
export type UpdateFeeTemplateInput = z.infer<typeof updateSchema>;
