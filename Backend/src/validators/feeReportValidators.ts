import { z } from 'zod';

export const studentParamSchema = z.object({
    studentId: z.coerce.number().int().positive("Student ID is required"),
});

export const classroomParamSchema = z.object({
    classroomId: z.coerce.number().int().positive("Classroom ID is required"),
});
