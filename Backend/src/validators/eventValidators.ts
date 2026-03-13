import { z } from 'zod';

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

export const createSchema = z.object({
    title: z.string().min(1, "Title is required").trim(),
    description: z.string().trim().optional(),
    event_date: z.coerce.date({ message: "Event date must be a valid date" }),
    start_time: z.string().regex(timeRegex, "Time must be in HH:MM format").optional(),
    end_time: z.string().regex(timeRegex, "Time must be in HH:MM format").optional(),
    is_all_day: z.boolean().default(true),
    audience: z.enum(['EVERYONE', 'ALL_STUDENTS', 'ALL_TEACHERS', 'ALL_PARENTS', 'SPECIFIC_CLASS', 'SPECIFIC_SECTION']),
    classroom_id: z.coerce.number().int().positive().optional(),
}).refine((data) => {
    if ((data.audience === 'SPECIFIC_CLASS' || data.audience === 'SPECIFIC_SECTION') && !data.classroom_id) {
        return false;
    }
    return true;
}, { message: "classroom_id is required for class-specific events", path: ["classroom_id"] })
.refine((data) => {
    if (!['SPECIFIC_CLASS', 'SPECIFIC_SECTION'].includes(data.audience) && data.classroom_id) {
        return false;
    }
    return true;
}, { message: "classroom_id is only allowed for class-specific events", path: ["classroom_id"] })
.refine((data) => {
    if (!data.is_all_day && (!data.start_time || !data.end_time)) {
        return false;
    }
    return true;
}, { message: "start_time and end_time are required for non-all-day events", path: ["start_time"] });

export const updateSchema = z.object({
    title: z.string().min(1).trim().optional(),
    description: z.string().trim().optional(),
    event_date: z.coerce.date().optional(),
    start_time: z.string().regex(timeRegex).optional(),
    end_time: z.string().regex(timeRegex).optional(),
    is_all_day: z.boolean().optional(),
    audience: z.enum(['EVERYONE', 'ALL_STUDENTS', 'ALL_TEACHERS', 'ALL_PARENTS', 'SPECIFIC_CLASS', 'SPECIFIC_SECTION']).optional(),
    classroom_id: z.coerce.number().int().positive().nullable().optional(),
});

export const listSchema = z.object({
    from_date: z.coerce.date().optional(),
    to_date: z.coerce.date().optional(),
    audience: z.enum(['EVERYONE', 'ALL_STUDENTS', 'ALL_TEACHERS', 'ALL_PARENTS', 'SPECIFIC_CLASS', 'SPECIFIC_SECTION']).optional(),
    classroom_id: z.coerce.number().int().positive().optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().optional(),
});
