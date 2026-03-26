import { z } from 'zod';

const addressSchema = z.object({
  street: z.string().max(255).optional(),
  landmark: z.string().max(255).optional(),
  city: z.string().min(1, 'City is required').max(100),
  state: z.string().min(1, 'State is required').max(100),
  pincode: z.string().regex(/^\d{6}$/, 'Pincode must be exactly 6 digits'),
  country: z.string().max(100).optional(),
});

export const createStudentSchema = z.object({
  first_name: z.string().min(1, 'First name is required').trim(),
  last_name: z.string().min(1, 'Last name is required').trim(),
  middle_name: z.string().trim().optional(),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER'], { message: 'Gender is required' }),
  date_of_birth: z.string().min(1, 'Date of birth is required'),
  blood_group: z.string().optional(),
  classroom_id: z.coerce.number({ message: 'Classroom is required' }).int().positive(),
  admission_number: z.string().min(1, 'Admission number is required').trim(),
  bus_id: z.coerce.number().int().positive().optional().or(z.literal('')).transform(v => v === '' ? undefined : v),
  admission_date: z.string().optional(),
  joining_date: z.string().optional(),
  address: addressSchema,
});

export const updateStudentSchema = createStudentSchema.partial();
export type CreateStudentFormData = z.infer<typeof createStudentSchema>;
export type UpdateStudentFormData = z.infer<typeof updateStudentSchema>;
