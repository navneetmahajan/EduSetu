import { z } from 'zod';

export const createSchema = z.object({
    classroom_id: z.coerce.number().int().positive(),
    teacher_id: z.coerce.number().int().positive(),
    subject_id: z.coerce.number().int().positive(),
    day_of_week: z.enum(['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']),
    period_number: z.coerce.number().int().min(1).max(10),
});

export const updateSchema = createSchema.partial();

export const listSchema = z.object({
    classroom_id: z.coerce.number().int().positive().optional(),
    teacher_id: z.coerce.number().int().positive().optional(),
    day_of_week: z.enum(['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']).optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
});
