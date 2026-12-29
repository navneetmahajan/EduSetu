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

        sendResponse(res, { statusCode: 200, message: "Exam retrieved successfully", data: exam });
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

            return sendResponse(res, { statusCode: 200, message: "Exams retrieved", data: {
                data,
                meta: {
                    totalCount: total,
                    totalPages: Math.ceil(total / pageSize),
                    currentPage: pageNumber,
                    itemsPerPage: pageSize,
                    hasNextPage: pageNumber * pageSize < total
                }
            } });
        }

        const data = await prisma.exam.findMany(queryArgs);
        sendResponse(res, { statusCode: 200, message: "Exams retrieved", data: data });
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

            await createLog({
                user_id: user.id,
                school_id: user.schoolId!,
                action_type: ACTION_TYPE.CREATE,
                entity_type: ENTITY_TYPE.EXAM,
                entity_id: exam.id,
                after_data: exam
            }, tx);

            return exam;
        });

        sendResponse(res, { statusCode: 201, message: "Exam created successfully", data: result });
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
                where: { id, school_id: user.schoolId!, is_deleted: false }
            });

            if (!existing) throw new APIError({ status: 404, message: "Exam not found" });

            if ((data.end_date ?? existing.end_date) < (data.start_date ?? existing.start_date)) {
                throw new APIError({ status: 400, message: "End date must be on or after start date" });
            }

            const updated = await tx.exam.update({
                where: { id },
                data
            });

            await createLog({
                user_id: user.id,
                school_id: user.schoolId!,
                action_type: ACTION_TYPE.UPDATE,
                entity_type: ENTITY_TYPE.EXAM,
                entity_id: id,
                before_data: existing,
                after_data: updated
            }, tx);

            return updated;
        });

        sendResponse(res, { statusCode: 200, message: "Exam updated successfully", data: result });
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
                where: { id, school_id: user.schoolId!, is_deleted: false }
            });

            if (!existing) throw new APIError({ status: 404, message: "Exam not found" });

            const deleted = await tx.exam.update({
                where: { id },
                data: {
                    is_deleted: true,
                    deleted_at: new Date()
                }
            });

            await createLog({
                user_id: user.id,
                school_id: user.schoolId!,
                action_type: ACTION_TYPE.DELETE,
                entity_type: ENTITY_TYPE.EXAM,
                entity_id: id,
                before_data: existing,
                after_data: deleted
            }, tx);
        });

        sendResponse(res, { statusCode: 200, message: "Exam deleted successfully" });
    } catch (error) {
        next(error);
    }
};
