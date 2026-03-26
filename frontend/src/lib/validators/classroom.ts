import { z } from 'zod';

export const createClassroomSchema = z.object({
  name: z.string().min(1, 'Class name is required').trim(),
  section: z.string().min(1, 'Section is required').trim(),
  room_number: z.string().min(1, 'Room number is required').trim(),
  academic_year: z.string().regex(/^\d{4}-\d{4}$/, 'Must be YYYY-YYYY format'),
  class_teacher_id: z.coerce.number({ message: 'Class teacher is required' }).int().positive(),
});

export const updateClassroomSchema = createClassroomSchema.partial();
export type CreateClassroomFormData = z.infer<typeof createClassroomSchema>;
