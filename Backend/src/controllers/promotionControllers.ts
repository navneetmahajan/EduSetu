import type { NextFunction, Request, Response } from "express";
import prisma from "../utils/prisma.js";
import APIError from "../utils/APIError.js";
import { sendResponse } from "../utils/sendResponse.js";
import { bulkPromoteSchema, createNextYearSchema, previewSchema } from "../validators/promotionValidators.js";
import { ACTION_TYPE, createLog } from "../utils/logs.js";
import { ENTITY_TYPE } from "@prisma/client";

interface AuthenticatedRequest extends Request {
    user?: { id: number; role: string; schoolId?: number };
}

export const preview = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { source_classroom_id } = previewSchema.parse(req.query);
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const sourceClassroom = await prisma.classroom.findFirst({
            where: { id: source_classroom_id, school_id: user.schoolId, is_deleted: false },
            select: { id: true, name: true, section: true, academic_year: true },
        });
        if (!sourceClassroom) throw new APIError({ status: 404, message: "Classroom not found" });

        const students = await prisma.student.findMany({
            where: { classroom_id: source_classroom_id, school_id: user.schoolId, is_deleted: false },
            select: { id: true, admission_number: true, first_name: true, middle_name: true, last_name: true },
        });

        // Suggest target: name + 1, same section, next academic year
        const yearParts = sourceClassroom.academic_year.split('-').map(Number);
        const startYear = yearParts[0] ?? 2025;
        const targetAcademicYear = `${startYear + 1}-${startYear + 2}`;
        const nextClassName = String(Number(sourceClassroom.name) + 1);

        const suggestedTarget = isNaN(Number(sourceClassroom.name)) ? null :
            await prisma.classroom.findFirst({
                where: {
                    school_id: user.schoolId,
                    name: nextClassName,
                    section: sourceClassroom.section,
                    academic_year: targetAcademicYear,
                    is_deleted: false,
                },
                select: { id: true, name: true, section: true, academic_year: true },
            });

        sendResponse(res, { statusCode: 200, data: { source_classroom: sourceClassroom, students, suggested_target: suggestedTarget } });
    } catch (error) {
        next(error);
    }
};

export const createNextYearClassrooms = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { source_academic_year, target_academic_year } = createNextYearSchema.parse(req.body);
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        if (source_academic_year === target_academic_year) {
            throw new APIError({ status: 400, message: "Source and target academic years must be different" });
        }

        // Fetch all active classrooms for the source academic year
        const sourceClassrooms = await prisma.classroom.findMany({
            where: { school_id: user.schoolId, academic_year: source_academic_year, is_deleted: false },
            select: { id: true, name: true, section: true, room_number: true, class_teacher_id: true },
        });

        if (sourceClassrooms.length === 0) {
            throw new APIError({ status: 404, message: "No classrooms found for the source academic year" });
        }

        // Fetch already-existing classrooms in target year to determine which to skip
        const existingTargetClassrooms = await prisma.classroom.findMany({
            where: {
                school_id: user.schoolId,
                academic_year: target_academic_year,
                is_deleted: false,
                name: { in: sourceClassrooms.map(c => c.name) },
                section: { in: sourceClassrooms.map(c => c.section) },
            },
            select: { name: true, section: true },
        });

        const existingSet = new Set(existingTargetClassrooms.map(c => `${c.name}__${c.section}`));

        const toCreate = sourceClassrooms.filter(c => !existingSet.has(`${c.name}__${c.section}`));
        const skippedCount = sourceClassrooms.length - toCreate.length;

        let createdClassrooms: { id: number; name: string; section: string; academic_year: string }[] = [];

        if (toCreate.length > 0) {
            createdClassrooms = await prisma.$transaction(async (tx) => {
                const created: { id: number; name: string; section: string; academic_year: string }[] = [];
                for (const src of toCreate) {
                    const classroom = await tx.classroom.create({
                        data: {
                            school_id: user.schoolId!,
                            name: src.name,
                            section: src.section,
                            room_number: src.room_number,
                            class_teacher_id: src.class_teacher_id,
                            academic_year: target_academic_year,
                        },
                        select: { id: true, name: true, section: true, academic_year: true },
                    });
                    created.push(classroom);
                }
                return created;
            });
        }

        sendResponse(res, {
            statusCode: 201,
            message: `Created ${createdClassrooms.length} classroom(s) for ${target_academic_year}`,
            data: {
                created_count: createdClassrooms.length,
                skipped_count: skippedCount,
                created_classrooms: createdClassrooms,
            },
        });
    } catch (error) {
        next(error);
    }
};

export const bulkPromote = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { source_classroom_id, target_classroom_id, student_ids } = bulkPromoteSchema.parse(req.body);
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        if (source_classroom_id === target_classroom_id) {
            throw new APIError({ status: 400, message: "Source and target classrooms must be different" });
        }

        // Validate both classrooms belong to the school
        const [sourceClassroom, targetClassroom] = await Promise.all([
            prisma.classroom.findFirst({
                where: { id: source_classroom_id, school_id: user.schoolId, is_deleted: false },
                select: { id: true, name: true, section: true, academic_year: true },
            }),
            prisma.classroom.findFirst({
                where: { id: target_classroom_id, school_id: user.schoolId, is_deleted: false },
                select: { id: true, name: true, section: true, academic_year: true },
            }),
        ]);

        if (!sourceClassroom) throw new APIError({ status: 404, message: "Source classroom not found" });
        if (!targetClassroom) throw new APIError({ status: 404, message: "Target classroom not found" });

        if (sourceClassroom.academic_year === targetClassroom.academic_year) {
            throw new APIError({ status: 400, message: "Source and target classrooms must be in different academic years" });
        }

        // Validate that all requested students exist in source classroom and are not deleted
        const validStudents = await prisma.student.findMany({
            where: {
                id: { in: student_ids },
                classroom_id: source_classroom_id,
                school_id: user.schoolId,
                is_deleted: false,
            },
            select: { id: true, classroom_id: true },
        });

        const validStudentIds = new Set(validStudents.map(s => s.id));
        const invalidIds = student_ids.filter(id => !validStudentIds.has(id));
        if (invalidIds.length > 0) {
            throw new APIError({ status: 400, message: `Student(s) not found in source classroom: ${invalidIds.join(', ')}` });
        }

        // Fetch students already in target classroom (for idempotency — skip silently)
        const alreadyInTarget = await prisma.student.findMany({
            where: {
                id: { in: student_ids },
                classroom_id: target_classroom_id,
                school_id: user.schoolId,
                is_deleted: false,
            },
            select: { id: true },
        });

        const alreadyInTargetIds = new Set(alreadyInTarget.map(s => s.id));
        const toPromoteIds = student_ids.filter(id => !alreadyInTargetIds.has(id));
        const skippedIds = student_ids.filter(id => alreadyInTargetIds.has(id));

        if (toPromoteIds.length > 0) {
            await prisma.$transaction(async (tx) => {
                // Fetch before state for audit
                const beforeStudents = await tx.student.findMany({
                    where: { id: { in: toPromoteIds } },
                    select: { id: true, classroom_id: true, first_name: true, last_name: true, admission_number: true },
                });

                await tx.student.updateMany({
                    where: { id: { in: toPromoteIds }, school_id: user.schoolId! },
                    data: { classroom_id: target_classroom_id },
                });

                // Audit log per student
                for (const student of beforeStudents) {
                    await createLog({
                        entity_id: student.id,
                        entity_type: ENTITY_TYPE.STUDENT,
                        action_type: ACTION_TYPE.UPDATE,
                        school_id: user.schoolId!,
                        user_id: user.id,
                        before_data: { classroom_id: student.classroom_id },
                        after_data: { classroom_id: target_classroom_id },
                    }, tx);
                }
            });
        }

        sendResponse(res, {
            statusCode: 200,
            message: `Promoted ${toPromoteIds.length} student(s) successfully`,
            data: {
                promoted_count: toPromoteIds.length,
                skipped_count: skippedIds.length,
                skipped_ids: skippedIds,
            },
        });
    } catch (error) {
        next(error);
    }
};
