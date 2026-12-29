import z from "zod";
import { ROLE } from '@prisma/client';

const ROLE_VALUES = Object.values(ROLE) as [string, ...string[]];

export const signInSchema = z.object({
    country_code: z.string().trim().min(1, 'Country code is required'),
    mobile_number: z.string().min(10, "Mobile number is required").max(15).trim(),
    password: z.string().min(1, "Password is required").max(128).trim()
});

export const registerSchema = z.object({
    first_name: z.string().min(1, "First name is required").max(50).trim(),
    middle_name: z.string().max(50).trim().optional(),
    last_name: z.string().max(50).trim().optional(),
    email: z.string().email("Invalid email address").toLowerCase().max(255),
    country_code: z.string().regex(/^\+\d{1,4}$/, "Invalid country code").default("+91"),
    mobile_number: z.string().regex(/^\d{10,15}$/, "Mobile number must be 10-15 digits"),
    password: z.string().min(8, "Password must be at least 8 characters").max(128).trim(),
    role: z.enum(ROLE_VALUES).default(ROLE.USER)
});


export const updateSchema = z.object({
    first_name: z.string().min(1, "First name is required").max(50).trim().optional(),
    middle_name: z.string().max(50).trim().optional(),
    last_name: z.string().max(50).trim().optional(),
    email: z.string().email("Invalid email address").toLowerCase().max(255).optional(),
});
