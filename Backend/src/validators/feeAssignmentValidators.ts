import { z } from 'zod';

export const createSchema = z.object({
    student_id: z.coerce.number().int().positive(),
    template_id: z.coerce.number().int().positive(),
});

export const bulkCreateSchema = z.object({
    template_id: z.coerce.number().int().positive(),
    student_ids: z.array(z.coerce.number().int().positive()).min(1).max(200, "Maximum 200 students per bulk assign"),
});

export const listSchema = z.object({
    student_id: z.coerce.number().int().positive().optional(),
    template_id: z.coerce.number().int().positive().optional(),
    classroom_id: z.coerce.number().int().positive().optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().optional(),
});
