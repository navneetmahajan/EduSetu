import { z } from 'zod';

export const bulkPromoteSchema = z.object({
    source_classroom_id: z.coerce.number().int().positive(),
    target_classroom_id: z.coerce.number().int().positive(),
    student_ids: z.array(z.coerce.number().int().positive()).min(1, "At least one student required"),
});

export const createNextYearSchema = z.object({
    source_academic_year: z.string().regex(/^\d{4}-\d{4}$/, "Must be in YYYY-YYYY format"),
    target_academic_year: z.string().regex(/^\d{4}-\d{4}$/, "Must be in YYYY-YYYY format"),
});

export const previewSchema = z.object({
    source_classroom_id: z.coerce.number().int().positive("Source classroom ID is required"),
});
