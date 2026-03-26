import { z } from 'zod';

export const loginSchema = z.object({
  country_code: z.string({ message: 'Country code is required' }).min(1, 'Country code is required'),
  mobile_number: z.string({ message: 'Mobile number is required' }).min(10, 'Enter a valid mobile number'),
  password: z.string({ message: 'Password is required' }).min(6, 'Password must be at least 6 characters'),
});

const registerBaseSchema = z.object({
  first_name: z.string({ message: 'First name is required' }).min(1, 'First name is required').max(50),
  middle_name: z.string().max(50).optional(),
  last_name: z.string().max(50).optional(),
  email: z.string({ message: 'Email is required' }).email('Enter a valid email'),
  country_code: z.string({ message: 'Country code is required' }).min(1, 'Country code is required'),
  mobile_number: z.string({ message: 'Mobile number is required' }).regex(/^\d{10,15}$/, 'Mobile number must be 10-15 digits'),
  password: z.string({ message: 'Password is required' }).min(8, 'Password must be at least 8 characters').max(128),
  confirm_password: z.string({ message: 'Please confirm your password' }).min(1, 'Please confirm your password'),
});

export const registerSchema = registerBaseSchema.refine(
  (data) => data.password === data.confirm_password,
  { message: 'Passwords do not match', path: ['confirm_password'] },
);

export type LoginFormData = z.infer<typeof loginSchema>;
export type RegisterFormData = z.infer<typeof registerBaseSchema>;
