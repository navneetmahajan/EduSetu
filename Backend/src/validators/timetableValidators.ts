import { z } from 'zod';
import { DAY_OF_WEEK } from '@prisma/client';
import { queryBoolean } from './commonValidators.js';

const id = z.coerce.number().int().positive();
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Time must be in HH:MM (24-hour) format");
const academicYear = z.string().regex(/^\d{4}-\d{4}$/, "Academic year must be in YYYY-YYYY format");
const workingDays = z.array(z.enum(DAY_OF_WEEK)).min(1, "At least one working day is required")
    .refine(days => new Set(days).size === days.length, "Working days must be unique");

const periodSchema = z.object({
    period_number: z.coerce.number().int().min(1).max(20),
    start_time: time,
    end_time: time,
    is_break: z.boolean().default(false),
    label: z.string().trim().max(50).optional(),
}).refine(p => p.start_time < p.end_time, { message: "Period must end after it starts", path: ["end_time"] });

const periods = z.array(periodSchema).min(1, "At least one period is required").max(20)
    .refine(ps => new Set(ps.map(p => p.period_number)).size === ps.length, "Period numbers must be unique")
    .refine(ps => {
        const sorted = [...ps].sort((a, b) => a.period_number - b.period_number);
        return sorted.every((p, i) => i === 0 || sorted[i - 1]!.end_time <= p.start_time);
    }, "Periods must be in time order and must not overlap");

export const createSchema = z.object({
    name: z.string().trim().min(1, "Name is required").max(255),
    academic_year: academicYear,
    working_days: workingDays,
    periods,
});

export const updateSchema = z.object({
    name: z.string().trim().min(1).max(255).optional(),
    academic_year: academicYear.optional(),
    working_days: workingDays.optional(),
});

export const updatePeriodsSchema = z.object({ periods });

export const scheduleSchema = z.object({
    classroom_id: id,
    // An empty list clears the classroom's schedule
    entries: z.array(z.object({
        classroom_id: id.optional(),
        period_number: z.coerce.number().int().min(1).max(20),
        day_of_week: z.enum(DAY_OF_WEEK),
        teacher_id: id,
        subject_id: id,
    })).max(140),
}).refine(d => d.entries.every(e => e.classroom_id === undefined || e.classroom_id === d.classroom_id), {
    message: "All entries must be for the selected classroom", path: ["entries"],
}).refine(d => new Set(d.entries.map(e => `${e.day_of_week}:${e.period_number}`)).size === d.entries.length, {
    message: "Only one entry is allowed per day and period", path: ["entries"],
});

export const listSchema = z.object({
    academic_year: z.string().optional(),
    is_active: queryBoolean.optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
});

export const viewSchema = z.object({
    classroom_id: id.optional(),
    teacher_id: id.optional(),
    day_of_week: z.enum(DAY_OF_WEEK).optional(),
}).refine(q => (q.classroom_id === undefined) !== (q.teacher_id === undefined), {
    message: "Provide either classroom_id or teacher_id",
});

export type CreateTimetableInput = z.infer<typeof createSchema>;
export type UpdateTimetableInput = z.infer<typeof updateSchema>;
export type UpdatePeriodsInput = z.infer<typeof updatePeriodsSchema>;
export type ScheduleInput = z.infer<typeof scheduleSchema>;
