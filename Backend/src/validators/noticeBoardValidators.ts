import { NOTICE_AUDIENCE } from '@prisma/client';
import { z } from 'zod';

export const createSchema = z.object({
    title: z.string().min(1, "Title is required").trim(),
    message: z.string().min(1, "Message is required"),
    audience: z.enum(NOTICE_AUDIENCE),
});

export const updateSchema = z.object({
    title: z.string().min(1).trim().optional(),
    message: z.string().min(1).optional(),
    audience: z.enum(NOTICE_AUDIENCE).optional(),
});

export const listSchema = z.object({
    audience: z.enum(NOTICE_AUDIENCE).optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().optional(),
});

export type CreateNoticeBoardInput = z.infer<typeof createSchema>;
export type UpdateNoticeBoardInput = z.infer<typeof updateSchema>;
