import { z } from 'zod';

export const createSchema = z.object({
    name: z.string().min(1, "Name is required").trim(),
    code: z.string().min(1, "Code is required").trim().toUpperCase(),
    description: z.string().trim().optional(),
});

export const updateSchema = z.object({
    name: z.string().min(1).trim().optional(),
    code: z.string().min(1).trim().toUpperCase().optional(),
    description: z.string().trim().optional(),
});

export const listSchema = z.object({
    name: z.string().optional(),
    code: z.string().optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().optional(),
});

export type CreateSubjectCatalogInput = z.infer<typeof createSchema>;
export type UpdateSubjectCatalogInput = z.infer<typeof updateSchema>;
