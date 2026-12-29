import { z } from 'zod';

const examFields = z.object({
    name: z.string().min(1).max(255),
    exam_type: z.enum(['UNIT_TEST', 'MID_TERM', 'FINAL', 'QUARTERLY']),
    academic_year: z.string().regex(/^\d{4}-\d{4}$/, "Must be in format YYYY-YYYY"),
    start_date: z.coerce.date(),
    end_date: z.coerce.date(),
});

export const createSchema = examFields.refine(data => data.end_date >= data.start_date, {
    message: "End date must be on or after start date",
    path: ["end_date"]
});

export const updateSchema = examFields.partial().refine(
    data => !data.start_date || !data.end_date || data.end_date >= data.start_date,
    { message: "End date must be on or after start date", path: ["end_date"] }
);

export const listSchema = z.object({
    exam_type: z.enum(['UNIT_TEST', 'MID_TERM', 'FINAL', 'QUARTERLY']).optional(),
    academic_year: z.string().optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
});
