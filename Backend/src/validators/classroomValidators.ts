import { z } from 'zod';

export const createSchema = z.object({
    name: z.string().min(1, "Class name is required").trim(),
    section: z.string().min(1, "Section is required").trim(),
    room_number: z.string().min(1, "Room number is required").trim(),
    class_teacher_id: z.coerce.number().int().positive("Class teacher ID must be a positive number"),
    academic_year: z.string().regex(/^\d{4}-\d{4}$/, "Academic year must be in YYYY-YYYY format"),
});

export const updateSchema = z.object({
    name: z.string().min(1).trim().optional(),
    section: z.string().min(1).trim().optional(),
    room_number: z.string().min(1).trim().optional(),
    class_teacher_id: z.coerce.number().int().positive().optional(),
    academic_year: z.string().regex(/^\d{4}-\d{4}$/).optional(),
});

export const listSchema = z.object({
    name: z.string().optional(),
    section: z.string().optional(),
    academic_year: z.string().optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().optional(),
});

export type CreateClassroomInput = z.infer<typeof createSchema>;
export type UpdateClassroomInput = z.infer<typeof updateSchema>;
