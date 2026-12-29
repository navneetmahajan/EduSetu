import { z } from 'zod';

// Common ID param validator — used for all /:id route params
export const idParamSchema = z.object({
    id: z.coerce.number({ message: "ID must be a number" }).int("ID must be an integer").positive("ID must be a positive number"),
});

export type IdParam = z.infer<typeof idParamSchema>;

// Address schema (reusable)
const addressSchema = z.object({
    street: z.string().max(255, "Street must be at most 255 characters").optional(),
    landmark: z.string().max(255, "Landmark must be at most 255 characters").optional(),
    city: z.string().min(1, "City is required").max(100, "City must be at most 100 characters"),
    state: z.string().min(1, "State is required").max(100, "State must be at most 100 characters"),
    pincode: z.string().regex(/^\d{6}$/, "Pincode must be exactly 6 digits"),
    country: z.string().max(100, "Country must be at most 100 characters").default("India"),
});

export default addressSchema;

/** Query-string boolean. z.coerce.boolean() would turn the string "false" into true. */
export const queryBoolean = z.preprocess(
    v => (v === 'true' ? true : v === 'false' ? false : v),
    z.boolean()
);
