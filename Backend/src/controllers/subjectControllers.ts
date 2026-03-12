import type { NextFunction, Request, Response } from "express";
import { idParamSchema } from "../validators/commonValidators.js";
import prisma from "../utils/prisma.js";
import APIError from "../utils/APIError.js";
import { sendResponse } from "../utils/sendResponse.js";
import { createSchema, updateSchema, listSchema } from "../validators/subjectValidators.js";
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

        const subject = await prisma.subject.findFirst({
            where: { id, is_deleted: false, class: { school_id: user.schoolId, is_deleted: false } },
            include: {
                subject_catalog: true,
                class: { select: { id: true, name: true, section: true } },
                teacher: { select: { id: true, first_name: true, last_name: true } },
            }
        });

        if (!subject) throw new APIError({ status: 404, message: "Subject not found" });

        sendResponse(res, { statusCode: 200, data: subject });
    } catch (error) {
        next(error);
    }
};

export const list = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const { class_id, teacher_id } = listSchema.parse(req.query);

        const _whereCondition: Prisma.SubjectWhereInput = {
            is_deleted: false,
            class: { school_id: user.schoolId, is_deleted: false }
        };
        if (class_id) _whereCondition.class_id = class_id;
        if (teacher_id) _whereCondition.teacher_id = teacher_id;

        const subjects = await prisma.subject.findMany({
            where: _whereCondition,
            include: {
                subject_catalog: { select: { name: true, code: true } },
                teacher: { select: { first_name: true, last_name: true } },
            }
        });

        sendResponse(res, { statusCode: 200, data: subjects });
    } catch (error) {
        next(error);
    }
};

export const create = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const payload = createSchema.parse(req.body);
        const user = (req as AuthenticatedRequest).user;

        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const isCatalogExists = await prisma.subject_Catalog.findFirst({ where: { id: payload.subject_catalog_id } });
        if (!isCatalogExists) throw new APIError({ status: 404, message: "Subject catalog not found" });

        const isClassroomExists = await prisma.classroom.findFirst({ where: { id: payload.class_id, is_deleted: false, school_id: user.schoolId } });
        if (!isClassroomExists) throw new APIError({ status: 404, message: "Classroom not found in this school" });

        const isTeacherExists = await prisma.teacher.findFirst({ where: { id: payload.teacher_id, is_deleted: false, school_id: user.schoolId } });
        if (!isTeacherExists) throw new APIError({ status: 404, message: "Teacher not found in this school" });

        const isDuplicate = await prisma.subject.findFirst({ where: { subject_catalog_id: payload.subject_catalog_id, class_id: payload.class_id } });
        if (isDuplicate) throw new APIError({ status: 409, message: "This subject already exists for this classroom" });

        const subject = await prisma.$transaction(async (tx) => {
            const created = await tx.subject.create({ data: payload });

            await createLog({
                entity_id: created.id,
                entity_type: ENTITY_TYPE.SUBJECT,
                action_type: ACTION_TYPE.CREATE,
                school_id: user.schoolId!,
                user_id: user.id,
                after_data: created,
            }, tx);

            return created;
        });

        sendResponse(res, { statusCode: 201, message: "Subject created successfully", data: subject });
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

        const isSubjectExists = await prisma.subject.findFirst({ where: { id, is_deleted: false, class: { school_id: user.schoolId, is_deleted: false } } });
        if (!isSubjectExists) throw new APIError({ status: 404, message: "Subject not found" });

        if (payload.teacher_id) {
            const isTeacher = await prisma.teacher.findFirst({ where: { id: payload.teacher_id, school_id: user.schoolId, is_deleted: false } });
            if (!isTeacher) throw new APIError({ status: 404, message: "Teacher not found in this school" });
        }

        const subjectData = Object.fromEntries(
            Object.entries(payload).filter(([, v]) => v !== undefined)
        ) as Prisma.SubjectUpdateInput;

        await prisma.$transaction(async (tx) => {
            const updated = await tx.subject.update({ where: { id: isSubjectExists.id }, data: subjectData });

            await createLog({
                entity_id: isSubjectExists.id,
                entity_type: ENTITY_TYPE.SUBJECT,
                action_type: ACTION_TYPE.UPDATE,
                school_id: user.schoolId!,
                user_id: user.id,
                before_data: isSubjectExists,
                after_data: updated,
            }, tx);
        });

        sendResponse(res, { statusCode: 200, message: "Subject updated successfully" });
    } catch (error) {
        next(error);
    }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = idParamSchema.parse(req.params);
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const isSubjectExists = await prisma.subject.findFirst({ where: { id, is_deleted: false, class: { school_id: user.schoolId, is_deleted: false } } });
        if (!isSubjectExists) throw new APIError({ status: 404, message: "Subject not found" });

        await prisma.$transaction(async (tx) => {
            await tx.subject.update({ where: { id: isSubjectExists.id }, data: { is_deleted: true, deleted_at: new Date() } });

            await createLog({
                entity_id: isSubjectExists.id,
                entity_type: ENTITY_TYPE.SUBJECT,
                action_type: ACTION_TYPE.DELETE,
                school_id: user.schoolId!,
                user_id: user.id,
                before_data: isSubjectExists,
            }, tx);
        });

        sendResponse(res, { statusCode: 200, message: "Subject deleted successfully" });
    } catch (error) {
        next(error);
    }
};
