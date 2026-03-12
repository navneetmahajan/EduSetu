import { z } from 'zod';

// Single attendance entry (used inside bulk array)
const attendanceEntrySchema = z.object({
    student_id: z.coerce.number().int().positive().optional(),
    teacher_id: z.coerce.number().int().positive().optional(),
    status: z.enum(['PRESENT', 'ABSENT', 'LEAVE', 'SICK']),
    notes: z.string().max(500).optional(),
}).refine(
    data => (data.student_id && !data.teacher_id) || (!data.student_id && data.teacher_id),
    { message: "Provide either student_id or teacher_id, not both" }
);

// Bulk mark attendance (teacher marks whole class)
export const bulkCreateSchema = z.object({
    date: z.coerce.date(),
    type: z.enum(['STUDENT', 'TEACHER']),
    classroom_id: z.coerce.number().int().positive().optional(), // for filtering/validation
    entries: z.array(attendanceEntrySchema).min(1, "At least one entry required").max(200, "Max 200 entries per request"),
});

// Single mark (for corrections)
export const createSchema = z.object({
    date: z.coerce.date(),
    type: z.enum(['STUDENT', 'TEACHER']),
    student_id: z.coerce.number().int().positive().optional(),
    teacher_id: z.coerce.number().int().positive().optional(),
    status: z.enum(['PRESENT', 'ABSENT', 'LEAVE', 'SICK']),
    notes: z.string().max(500).optional(),
}).refine(
    data => (data.student_id && !data.teacher_id) || (!data.student_id && data.teacher_id),
    { message: "Provide either student_id or teacher_id, not both" }
);

export const updateSchema = z.object({
    status: z.enum(['PRESENT', 'ABSENT', 'LEAVE', 'SICK']).optional(),
    notes: z.string().max(500).optional(),
});

export const listSchema = z.object({
    date: z.coerce.date().optional(),
    date_from: z.coerce.date().optional(),
    date_to: z.coerce.date().optional(),
    student_id: z.coerce.number().int().positive().optional(),
    teacher_id: z.coerce.number().int().positive().optional(),
    classroom_id: z.coerce.number().int().positive().optional(),
    type: z.enum(['STUDENT', 'TEACHER']).optional(),
    status: z.enum(['PRESENT', 'ABSENT', 'LEAVE', 'SICK']).optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
});

export type BulkCreateInput = z.infer<typeof bulkCreateSchema>;
export type CreateAttendanceInput = z.infer<typeof createSchema>;
export type UpdateAttendanceInput = z.infer<typeof updateSchema>;
