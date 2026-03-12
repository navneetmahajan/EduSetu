import { z } from 'zod';

const busAttendanceEntrySchema = z.object({
    student_id: z.coerce.number().int().positive(),
    boarded: z.boolean(),
});

// Bulk mark bus attendance (bus staff marks entire route)
export const bulkCreateSchema = z.object({
    date: z.coerce.date(),
    route_id: z.coerce.number().int().positive(),
    entries: z.array(busAttendanceEntrySchema).min(1).max(200),
});

export const listSchema = z.object({
    date: z.coerce.date().optional(),
    route_id: z.coerce.number().int().positive().optional(),
    student_id: z.coerce.number().int().positive().optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
});

export type BulkBusAttendanceInput = z.infer<typeof bulkCreateSchema>;
