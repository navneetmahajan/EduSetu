import { z } from 'zod';

export const createSubjectSchema = z.object({
  subject_catalog_id: z.coerce.number({ message: 'Subject is required' }).int().positive(),
  class_id: z.coerce.number({ message: 'Classroom is required' }).int().positive(),
  teacher_id: z.coerce.number({ message: 'Teacher is required' }).int().positive(),
  passing_marks: z.coerce.number({ message: 'Passing marks required' }).int().nonnegative(),
});

export const updateSubjectSchema = createSubjectSchema.partial();
export type CreateSubjectFormData = z.infer<typeof createSubjectSchema>;
