import { z } from 'zod';
import { queryBoolean } from './commonValidators.js';

/** Identifies a registered user by their sign-in number, so no user directory has to be exposed to schools. */
const userLookup = {
    country_code: z.string().regex(/^\+\d{1,4}$/, "Invalid country code").default("+91"),
    mobile_number: z.string().trim().regex(/^\d{10,15}$/, "Mobile number must be 10-15 digits"),
};

const roleIds = z.array(z.number().int().positive())
    .min(1, "Select at least one role")
    .max(50)
    .transform(ids => [...new Set(ids)]);

export const memberParamSchema = z.object({
    id: z.coerce.number().int().positive(),
    memberId: z.coerce.number().int().positive(),
});

export const listSchema = z.object({
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
    search: z.string().trim().max(100).optional(),
    is_owner: queryBoolean.optional(),
    is_active: queryBoolean.optional(),
});

export const createSchema = z.object({ ...userLookup, role_ids: roleIds });

export const updateSchema = z.object({
    role_ids: roleIds.optional(),
    is_active: z.boolean().optional(),
}).refine(data => data.role_ids !== undefined || data.is_active !== undefined, { message: "No update fields provided" });

export const ownerSchema = z.object(userLookup);

export type ListMembersQuery = z.infer<typeof listSchema>;
export type CreateMemberInput = z.infer<typeof createSchema>;
export type UpdateMemberInput = z.infer<typeof updateSchema>;
export type SetOwnerInput = z.infer<typeof ownerSchema>;
