import { GENDER, TEACHER_TYPE } from "@prisma/client";
import z from "zod";
import addressSchema from "./commonValidators.js";

export const createSchema = z.object({
  user_id: z.coerce.number().int().positive(),
  first_name: z.string().trim(),
  middle_name: z.string().optional(),
  last_name: z.string().trim(),
  joining_date: z.coerce.date().optional(),
  type: z.enum(TEACHER_TYPE),
  school_id: z.coerce.number().int(),
  qualification: z.string().optional(),
  department: z.string(),
  gender: z.enum(GENDER),
  address: addressSchema
});

export const updateSchema = z.object({
  user_id: z.coerce.number().int().positive().optional(),
  first_name: z.string().trim().optional(),
  middle_name: z.string().optional(),
  last_name: z.string().trim().optional(),
  joining_date: z.coerce.date().optional(),
  type: z.enum(TEACHER_TYPE).optional(),
  school_id: z.coerce.number().int().optional(),
  qualification: z.string().optional(),
  department: z.string().optional(),
  gender: z.enum(GENDER).optional(),
  address: addressSchema.optional()
});

export const getAllSchema = z.object({
  name: z.string().trim().optional(),
});

export type createSchemaInput = z.infer<typeof createSchema>
export type updateSchemaInput = z.infer<typeof updateSchema>
export type getAllSchema = z.infer<typeof getAllSchema>