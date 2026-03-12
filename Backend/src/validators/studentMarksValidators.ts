import { z } from 'zod';

const marksEntrySchema = z.object({
    student_id: z.coerce.number().int().positive(),
    total_marks: z.coerce.number().int().positive(),
    marks_obtained: z.coerce.number().int().nonnegative(),
}).refine(data => data.marks_obtained <= data.total_marks, {
    message: "Marks obtained cannot exceed total marks",
    path: ["marks_obtained"]
});

export const bulkCreateSchema = z.object({
    exam_id: z.coerce.number().int().positive(),
    subject_id: z.coerce.number().int().positive(),
    entries: z.array(marksEntrySchema).min(1).max(200),
});

export const createSchema = z.object({
    exam_id: z.coerce.number().int().positive(),
    subject_id: z.coerce.number().int().positive(),
    student_id: z.coerce.number().int().positive(),
    total_marks: z.coerce.number().int().positive(),
    marks_obtained: z.coerce.number().int().nonnegative(),
}).refine(data => data.marks_obtained <= data.total_marks, {
    message: "Marks obtained cannot exceed total marks",
    path: ["marks_obtained"]
});

export const updateSchema = z.object({
    total_marks: z.coerce.number().int().positive().optional(),
    marks_obtained: z.coerce.number().int().nonnegative().optional(),
}).refine(data => {
    if (data.total_marks !== undefined && data.marks_obtained !== undefined) {
        return data.marks_obtained <= data.total_marks;
    }
    return true; // If only one is provided, we check in controller logic instead
}, { message: "Marks obtained cannot exceed total marks" });

export const listSchema = z.object({
    exam_id: z.coerce.number().int().positive().optional(),
    subject_id: z.coerce.number().int().positive().optional(),
    student_id: z.coerce.number().int().positive().optional(),
    classroom_id: z.coerce.number().int().positive().optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
});
