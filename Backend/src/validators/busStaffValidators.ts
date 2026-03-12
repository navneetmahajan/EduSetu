import { GENDER } from '@prisma/client';
import { z } from 'zod';
import addressSchema from './commonValidators.js';

export const createSchema = z.object({
    name: z.string().min(1, "Name is required").trim(),
    gender: z.enum(GENDER),
    user_id: z.coerce.number().int().positive("User ID is required"),
    bus_route_id: z.coerce.number().int().positive("Bus route ID is required"),
    license_number: z.string().min(1, "License number is required").trim(),
    license_expiry: z.coerce.date({ message: "License expiry must be a valid date" }),
    staff_type: z.string().min(1, "Staff type is required").trim(),
    joining_date: z.coerce.date().optional(),
    address: addressSchema,
});

export const updateSchema = z.object({
    name: z.string().min(1).trim().optional(),
    gender: z.enum(GENDER).optional(),
    user_id: z.coerce.number().int().positive().optional(),
    bus_route_id: z.coerce.number().int().positive().optional(),
    license_number: z.string().min(1).trim().optional(),
    license_expiry: z.coerce.date().optional(),
    staff_type: z.string().min(1).trim().optional(),
    joining_date: z.coerce.date().optional(),
    address: addressSchema.optional(),
});

export const listSchema = z.object({
    name: z.string().optional(),
    staff_type: z.string().optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().optional(),
});

export type CreateBusStaffInput = z.infer<typeof createSchema>;
export type UpdateBusStaffInput = z.infer<typeof updateSchema>;
