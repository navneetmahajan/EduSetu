import { GENDER } from '@prisma/client';
import { z } from 'zod';
import addressSchema from './commonValidators.js';

export const createSchema = z.object({
    admission_number: z.string().min(1, "Admission number is required").trim(),
    first_name: z.string().min(1, "First name is required").trim(),
    middle_name: z.string().trim().optional(),
    last_name: z.string().min(1, "Last name is required").trim(),
    date_of_birth: z.coerce.date({ message: "Date of birth must be a valid date" }),
    gender: z.enum(GENDER),
    blood_group: z.string().optional(),
    classroom_id: z.coerce.number().int().positive("Classroom ID is required"),
    bus_id: z.coerce.number().int().positive().optional(),
    admission_date: z.coerce.date().optional(),
    joining_date: z.coerce.date().optional(),
    address: addressSchema,
});

export const updateSchema = z.object({
    first_name: z.string().min(1).trim().optional(),
    middle_name: z.string().trim().optional(),
    last_name: z.string().min(1).trim().optional(),
    date_of_birth: z.coerce.date().optional(),
    gender: z.enum(GENDER).optional(),
    blood_group: z.string().optional(),
    classroom_id: z.coerce.number().int().positive().optional(),
    bus_id: z.coerce.number().int().positive().optional(),
    admission_date: z.coerce.date().optional(),
    joining_date: z.coerce.date().optional(),
    address: addressSchema.optional(),
});

export const listSchema = z.object({
    name: z.string().optional(),
    gender: z.enum(GENDER).optional(),
    classroom_id: z.coerce.number().int().positive().optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().optional(),
});

export type CreateStudentInput = z.infer<typeof createSchema>;
export type UpdateStudentInput = z.infer<typeof updateSchema>;
