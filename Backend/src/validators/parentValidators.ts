import { GENDER } from '@prisma/client';
import { z } from 'zod';
import addressSchema from './commonValidators.js';

export const createSchema = z.object({
    name: z.string().min(1, "Name is required").trim(),
    gender: z.enum(GENDER),
    occupation: z.string().min(1, "Occupation is required").trim(),
    country_code: z.string().min(1, "Country code is required"),
    mobile_number: z.string().min(1, "Mobile number is required"),
    email: z.string().email("Invalid email").optional(),
    user_id: z.coerce.number().int().positive().optional(),
    address: addressSchema.optional(),
});

export const updateSchema = z.object({
    name: z.string().min(1).trim().optional(),
    gender: z.enum(GENDER).optional(),
    occupation: z.string().min(1).trim().optional(),
    country_code: z.string().min(1).optional(),
    mobile_number: z.string().min(1).optional(),
    email: z.string().email().optional(),
    user_id: z.coerce.number().int().positive().optional(),
    address: addressSchema.optional(),
});

export const listSchema = z.object({
    name: z.string().optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().optional(),
});

export type CreateParentInput = z.infer<typeof createSchema>;
export type UpdateParentInput = z.infer<typeof updateSchema>;
