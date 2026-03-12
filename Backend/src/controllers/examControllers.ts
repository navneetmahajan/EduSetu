import type { NextFunction, Request, Response } from "express";
import prisma from "../utils/prisma.js";
import APIError from "../utils/APIError.js";
import { sendResponse } from "../utils/sendResponse.js";
import { ACTION_TYPE, createLog } from "../utils/logs.js";
import { ENTITY_TYPE } from "@prisma/client";

interface AuthenticatedRequest extends Request {
    user?: { id: number; role: string; schoolId?: number };
}

export const show = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const id = Number(req.params.id);

        const exam = await prisma.exam.findFirst({
            where: {
                id,
                school_id: user.schoolId,
                is_deleted: false,
            }
        });

        if (!exam) {
            throw new APIError({ status: 404, message: "Exam not found" });
        }

        sendResponse(res, 200, "Exam retrieved successfully", exam);
    } catch (error) {
        next(error);
    }
};

export const list = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const { exam_type, academic_year, page, limit } = req.query;

        const where: any = {
            school_id: user.schoolId,
            is_deleted: false,
        };

        if (exam_type) where.exam_type = exam_type;
        if (academic_year) where.academic_year = academic_year;

        let queryArgs: any = {
            where,
            orderBy: { start_date: 'desc' }
        };

        if (page && limit) {
            const pageNumber = Number(page);
            const pageSize = Number(limit);
            queryArgs.skip = (pageNumber - 1) * pageSize;
            queryArgs.take = pageSize;

            const [total, data] = await prisma.$transaction([
                prisma.exam.count({ where }),
                prisma.exam.findMany(queryArgs)
            ]);

            return sendResponse(res, 200, "Exams retrieved", {
                data,
                meta: {
                    total,
                    page: pageNumber,
                    limit: pageSize,
                    totalPages: Math.ceil(total / pageSize)
                }
            });
        }

        const data = await prisma.exam.findMany(queryArgs);
        sendResponse(res, 200, "Exams retrieved", data);
    } catch (error) {
        next(error);
    }
};

export const create = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const data = req.body;

        const result = await prisma.$transaction(async (tx) => {
            const exam = await tx.exam.create({
                data: {
                    ...data,
                    school_id: user.schoolId!
                }
            });

            await createLog(tx, {
                user_id: user.id,
                school_id: user.schoolId!,
                action_type: ACTION_TYPE.CREATE,
                entity_type: ENTITY_TYPE.EXAM,
                entity_id: exam.id,
                before_data: null,
                after_data: exam
            });

            return exam;
        });

        sendResponse(res, 201, "Exam created successfully", result);
    } catch (error) {
        next(error);
    }
};

export const update = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const id = Number(req.params.id);
        const data = req.body;

        const result = await prisma.$transaction(async (tx) => {
            const existing = await tx.exam.findFirst({
                where: { id, school_id: user.schoolId, is_deleted: false }
            });

            if (!existing) throw new APIError({ status: 404, message: "Exam not found" });

            const updated = await tx.exam.update({
                where: { id },
                data
            });

            await createLog(tx, {
                user_id: user.id,
                school_id: user.schoolId!,
                action_type: ACTION_TYPE.UPDATE,
                entity_type: ENTITY_TYPE.EXAM,
                entity_id: id,
                before_data: existing,
                after_data: updated
            });

            return updated;
        });

        sendResponse(res, 200, "Exam updated successfully", result);
    } catch (error) {
        next(error);
    }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const id = Number(req.params.id);

        await prisma.$transaction(async (tx) => {
            const existing = await tx.exam.findFirst({
                where: { id, school_id: user.schoolId, is_deleted: false }
            });

            if (!existing) throw new APIError({ status: 404, message: "Exam not found" });

            const deleted = await tx.exam.update({
                where: { id },
                data: {
                    is_deleted: true,
                    deleted_at: new Date()
                }
            });

            await createLog(tx, {
                user_id: user.id,
                school_id: user.schoolId!,
                action_type: ACTION_TYPE.DELETE,
                entity_type: ENTITY_TYPE.EXAM,
                entity_id: id,
                before_data: existing,
                after_data: deleted
            });
        });

        sendResponse(res, 200, "Exam deleted successfully");
    } catch (error) {
        next(error);
    }
};
