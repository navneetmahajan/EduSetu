import { z } from 'zod';
import addressSchema from './commonValidators.js';

// Enums matching Prisma schema
const SCHOOL_TYPE = ['K12', 'COACHING', 'COLLEGE', 'PRESCHOOL'] as const;
const SUBSCRIPTION_PLAN = ['FREE_TRIAL', 'PRO'] as const;


// Create school validation
export const createSchema = z.object({
    name: z.string().min(1, "School name is required").max(255, "Name must be at most 255 characters"),
    code: z.string().min(1, "School code is required").max(50, "Code must be at most 50 characters").regex(/^[A-Z0-9-]+$/, "Code must contain only uppercase letters, numbers, and hyphens"),
    affiliation_board: z.string().max(100, "Affiliation board must be at most 100 characters").optional(),
    affiliation_number: z.string().max(50, "Affiliation number must be at most 50 characters").optional(),
    school_type: z.enum(SCHOOL_TYPE, { message: "Invalid school type" }),
    establishment_year: z.number().int().min(1800, "Year must be after 1800").max(new Date().getFullYear(), "Year cannot be in the future").optional(),
    subscription_plan: z.enum(SUBSCRIPTION_PLAN, { message: "Invalid subscription plan" }).default('FREE_TRIAL'),
    is_active: z.boolean().default(true),
    email: z.string().email("Invalid email format"),
    country_code: z.string().regex(/^\+\d{1,4}$/, "Country code must start with + followed by 1-4 digits"),
    mobile_number: z.string().regex(/^\d{10}$/, "Mobile number must be exactly 10 digits"),
    address: addressSchema,
});

// Update school - body (id validated separately via params)
export const updateSchema = z.object({
    name: z.string().min(1).max(255).optional(),
    code: z.string().min(1).max(50).regex(/^[A-Z0-9-]+$/).optional(),
    affiliation_board: z.string().max(100).optional(),
    affiliation_number: z.string().max(50).optional(),
    school_type: z.enum(SCHOOL_TYPE).optional(),
    establishment_year: z.number().int().min(1800).max(new Date().getFullYear()).optional(),
    subscription_plan: z.enum(SUBSCRIPTION_PLAN).optional(),
    is_active: z.boolean().optional(),
    email: z.string().email().optional(),
    country_code: z.string().regex(/^\+\d{1,4}$/).optional(),
    mobile_number: z.string().regex(/^\d{10}$/).optional(),
    address: addressSchema.partial().optional(),
});



// List schools query params validation
export const listSchema = z.object({
    is_active: z.enum(['true', 'false']).optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
    name: z.string().max(255).optional(),
    school_type: z.enum(SCHOOL_TYPE).optional(),
});

// Type exports for use in controllers
export type CreateSchoolInput = z.infer<typeof createSchema>;
export type UpdateSchoolInput = z.infer<typeof updateSchema>;
// export type ListSchoolsQuery = z.infer<typeof listSchema>;