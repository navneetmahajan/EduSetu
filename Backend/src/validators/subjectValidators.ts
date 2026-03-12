import { z } from 'zod';

export const createSchema = z.object({
    subject_catalog_id: z.coerce.number().int().positive("Subject catalog ID is required"),
    class_id: z.coerce.number().int().positive("Class ID is required"),
    teacher_id: z.coerce.number().int().positive("Teacher ID is required"),
    passing_marks: z.coerce.number().int().nonnegative("Passing marks must be 0 or more"),
});

export const updateSchema = z.object({
    subject_catalog_id: z.coerce.number().int().positive().optional(),
    class_id: z.coerce.number().int().positive().optional(),
    teacher_id: z.coerce.number().int().positive().optional(),
    passing_marks: z.coerce.number().int().nonnegative().optional(),
});

export const listSchema = z.object({
    class_id: z.coerce.number().int().positive().optional(),
    teacher_id: z.coerce.number().int().positive().optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().optional(),
});

export type CreateSubjectInput = z.infer<typeof createSchema>;
export type UpdateSubjectInput = z.infer<typeof updateSchema>;
