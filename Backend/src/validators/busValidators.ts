import { z } from 'zod';

export const createSchema = z.object({
    vehicle_reg_number: z.string().min(1, "Vehicle registration number is required").trim(),
});

export const updateSchema = z.object({
    vehicle_reg_number: z.string().min(1).trim().optional(),
});

export const listSchema = z.object({
    vehicle_reg_number: z.string().optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().optional(),
});

export type CreateBusInput = z.infer<typeof createSchema>;
export type UpdateBusInput = z.infer<typeof updateSchema>;
