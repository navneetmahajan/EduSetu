import { z } from 'zod';

const addressSchema = z.object({
  street: z.string().max(255).optional(),
  landmark: z.string().max(255).optional(),
  city: z.string().min(1, 'City is required'),
  state: z.string().min(1, 'State is required'),
  pincode: z.string().regex(/^\d{6}$/, 'Pincode must be 6 digits'),
  country: z.string().optional(),
});

export const createTeacherSchema = z.object({
  user_id: z.coerce.number({ message: 'User is required' }).int().positive(),
  first_name: z.string().min(1, 'First name is required').trim(),
  last_name: z.string().min(1, 'Last name is required').trim(),
  middle_name: z.string().trim().optional(),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER'], { message: 'Gender is required' }),
  type: z.enum(['PGT', 'TGT', 'NTT'], { message: 'Teacher type is required' }),
  department: z.string().min(1, 'Department is required'),
  qualification: z.string().optional(),
  joining_date: z.string().optional(),
  address: addressSchema,
});

export const updateTeacherSchema = createTeacherSchema.partial();
export type CreateTeacherFormData = z.infer<typeof createTeacherSchema>;
