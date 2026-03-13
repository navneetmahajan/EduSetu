import type { NextFunction, Request, Response } from "express";
import { idParamSchema } from "../validators/commonValidators.js";
import prisma from "../utils/prisma.js";
import APIError from "../utils/APIError.js";
import { sendResponse } from "../utils/sendResponse.js";
import { createSchema, updateSchema, listSchema } from "../validators/classroomValidators.js";
import { ACTION_TYPE, createLog } from "../utils/logs.js";
import { ENTITY_TYPE, Prisma } from "@prisma/client";

interface AuthenticatedRequest extends Request {
    user?: { id: number; role: string; schoolId?: number };
}

export const show = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = idParamSchema.parse(req.params);
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const classroom = await prisma.classroom.findFirst({
            where: { id, school_id: user.schoolId, is_deleted: false },
            include: {
                class_teacher: {
                    select: { first_name: true, last_name: true, id: true }
                },
                _count: { select: { students: true } }
            }
        });

        if (!classroom) throw new APIError({ status: 404, message: "Classroom not found" });

        sendResponse(res, { statusCode: 200, data: classroom });
    } catch (error) {
        next(error);
    }
};

export const list = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const query = listSchema.parse(req.query);
        const { name, section, academic_year } = query;
        const where: Prisma.ClassroomWhereInput = { school_id: user.schoolId, is_deleted: false };

        if (name) where.name = { contains: name, mode: "insensitive" };
        if (section) where.section = { contains: section, mode: "insensitive" };
        if (academic_year) where.academic_year = academic_year;

        const classrooms = await prisma.classroom.findMany({ where });

        sendResponse(res, { statusCode: 200, data: classrooms });
    } catch (error) {
        next(error);
    }
};

export const create = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const payload = createSchema.parse(req.body);
        const user = (req as AuthenticatedRequest).user;

        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const isSchoolExists = await prisma.school.findFirst({ where: { id: user.schoolId, is_active: true, is_deleted: false } });
        if (!isSchoolExists) throw new APIError({ status: 404, message: "School does not exist" });

        const isTeacherExists = await prisma.teacher.findFirst({ where: { id: payload.class_teacher_id, is_deleted: false, school_id: isSchoolExists.id } });
        if (!isTeacherExists) throw new APIError({ status: 404, message: "Class teacher not found in this school" });

        const isDuplicate = await prisma.classroom.findFirst({
            where: { school_id: isSchoolExists.id, name: payload.name, section: payload.section, is_deleted: false }
        });
        if (isDuplicate) throw new APIError({ status: 409, message: "A classroom with this name and section already exists" });

        const classroom = await prisma.$transaction(async (tx) => {
            const created = await tx.classroom.create({
                data: {
                    school_id: isSchoolExists.id,
                    name: payload.name,
                    section: payload.section,
                    room_number: payload.room_number,
                    class_teacher_id: payload.class_teacher_id,
                    academic_year: payload.academic_year,
                }
            });

            await createLog({
                entity_id: created.id,
                entity_type: ENTITY_TYPE.CLASSROOM,
                action_type: ACTION_TYPE.CREATE,
                school_id: isSchoolExists.id,
                user_id: user.id,
                after_data: created,
            }, tx);

            return created;
        });

        sendResponse(res, { statusCode: 201, message: "Classroom created successfully", data: classroom });
    } catch (error) {
        next(error);
    }
};

export const update = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const payload = updateSchema.parse(req.body);
        const { id } = idParamSchema.parse(req.params);
        const user = (req as AuthenticatedRequest).user;

        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const isClassroomExists = await prisma.classroom.findFirst({ where: { id, school_id: user.schoolId, is_deleted: false } });
        if (!isClassroomExists) throw new APIError({ status: 404, message: "Classroom not found" });

        if (payload.class_teacher_id) {
            const isTeacher = await prisma.teacher.findFirst({ where: { id: payload.class_teacher_id, school_id: user.schoolId, is_deleted: false } });
            if (!isTeacher) throw new APIError({ status: 404, message: "Teacher not found in this school" });
        }

        const classroomData = Object.fromEntries(
            Object.entries(payload).filter(([, v]) => v !== undefined)
        ) as Prisma.ClassroomUpdateInput;

        await prisma.$transaction(async (tx) => {
            const updated = await tx.classroom.update({ where: { id: isClassroomExists.id }, data: classroomData });

            await createLog({
                entity_id: isClassroomExists.id,
                entity_type: ENTITY_TYPE.CLASSROOM,
                action_type: ACTION_TYPE.UPDATE,
                school_id: isClassroomExists.school_id,
                user_id: user.id,
                before_data: isClassroomExists,
                after_data: updated,
            }, tx);
        });

        sendResponse(res, { statusCode: 200, message: "Classroom updated successfully" });
    } catch (error) {
        next(error);
    }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = idParamSchema.parse(req.params);
        const user = (req as AuthenticatedRequest).user;

        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const isClassroomExists = await prisma.classroom.findFirst({ where: { id, school_id: user.schoolId, is_deleted: false } });
        if (!isClassroomExists) throw new APIError({ status: 404, message: "Classroom not found" });

        await prisma.$transaction(async (tx) => {
            await tx.classroom.update({ where: { id: isClassroomExists.id }, data: { is_deleted: true, deleted_at: new Date() } });

            await createLog({
                entity_id: isClassroomExists.id,
                entity_type: ENTITY_TYPE.CLASSROOM,
                action_type: ACTION_TYPE.DELETE,
                school_id: isClassroomExists.school_id,
                user_id: user.id,
                before_data: isClassroomExists,
            }, tx);
        });

        sendResponse(res, { statusCode: 200, message: "Classroom deleted successfully" });
    } catch (error) {
        next(error);
    }
};
