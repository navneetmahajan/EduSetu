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

        const lecture = await prisma.lecture.findFirst({
            where: {
                id,
                is_deleted: false,
                classroom: { school_id: user.schoolId, is_deleted: false }
            },
            include: {
                classroom: { select: { name: true, section: true } },
                teacher: { select: { first_name: true, last_name: true } },
                subject: { select: { subject_catalog: { select: { name: true } } } },
            }
        });

        if (!lecture) {
            throw new APIError({ status: 404, message: "Lecture not found" });
        }

        sendResponse(res, 200, "Lecture retrieved successfully", lecture);
    } catch (error) {
        next(error);
    }
};

export const list = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const { classroom_id, teacher_id, day_of_week, page, limit } = req.query;

        const where: any = {
            is_deleted: false,
            classroom: { school_id: user.schoolId, is_deleted: false }
        };

        if (classroom_id) where.classroom_id = Number(classroom_id);
        if (teacher_id) where.teacher_id = Number(teacher_id);
        if (day_of_week) where.day_of_week = day_of_week;

        let queryArgs: any = {
            where,
            include: {
                classroom: { select: { name: true, section: true } },
                teacher: { select: { first_name: true, last_name: true } },
                subject: { select: { subject_catalog: { select: { name: true } } } },
            },
            orderBy: [
                { day_of_week: 'asc' },
                { period_number: 'asc' }
            ]
        };

        if (page && limit) {
            const pageNumber = Number(page);
            const pageSize = Number(limit);
            queryArgs.skip = (pageNumber - 1) * pageSize;
            queryArgs.take = pageSize;

            const [total, data] = await prisma.$transaction([
                prisma.lecture.count({ where }),
                prisma.lecture.findMany(queryArgs)
            ]);

            return sendResponse(res, 200, "Lectures retrieved", {
                data,
                meta: {
                    total,
                    page: pageNumber,
                    limit: pageSize,
                    totalPages: Math.ceil(total / pageSize)
                }
            });
        }

        const data = await prisma.lecture.findMany(queryArgs);
        sendResponse(res, 200, "Lectures retrieved", data);
    } catch (error) {
        next(error);
    }
};

export const create = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const data = req.body;

        const classroom = await prisma.classroom.findFirst({ where: { id: data.classroom_id, school_id: user.schoolId, is_deleted: false } });
        if (!classroom) throw new APIError({ status: 404, message: "Classroom not found in this school" });

        const teacher = await prisma.teacher.findFirst({ where: { id: data.teacher_id, school_id: user.schoolId, is_deleted: false } });
        if (!teacher) throw new APIError({ status: 404, message: "Teacher not found in this school" });

        const subject = await prisma.subject.findFirst({
            where: {
                id: data.subject_id,
                is_deleted: false,
                class: { school_id: user.schoolId, is_deleted: false }
            }
        });
        if (!subject) throw new APIError({ status: 404, message: "Subject not found in this school" });

        const conflict = await prisma.lecture.findFirst({
            where: {
                classroom_id: data.classroom_id,
                day_of_week: data.day_of_week,
                period_number: data.period_number,
                is_deleted: false
            }
        });

        if (conflict) {
            throw new APIError({ status: 400, message: "A lecture already exists for this classroom, day, and period" });
        }

        const result = await prisma.$transaction(async (tx) => {
            const lecture = await tx.lecture.create({
                data: {
                    classroom_id: data.classroom_id,
                    teacher_id: data.teacher_id,
                    subject_id: data.subject_id,
                    day_of_week: data.day_of_week,
                    period_number: data.period_number
                }
            });

            await createLog(tx, {
                user_id: user.id,
                school_id: user.schoolId!,
                action_type: ACTION_TYPE.CREATE,
                entity_type: ENTITY_TYPE.LECTURE,
                entity_id: lecture.id,
                before_data: null,
                after_data: lecture
            });

            return lecture;
        });

        sendResponse(res, 201, "Lecture created successfully", result);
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
            const existing = await tx.lecture.findFirst({
                where: { id, is_deleted: false, classroom: { school_id: user.schoolId, is_deleted: false } }
            });

            if (!existing) throw new APIError({ status: 404, message: "Lecture not found" });

            if (data.classroom_id || data.day_of_week || data.period_number) {
                const checkClassroomId = data.classroom_id || existing.classroom_id;
                const checkDay = data.day_of_week || existing.day_of_week;
                const checkPeriod = data.period_number || existing.period_number;

                const conflict = await tx.lecture.findFirst({
                    where: {
                        classroom_id: checkClassroomId,
                        day_of_week: checkDay,
                        period_number: checkPeriod,
                        is_deleted: false,
                        id: { not: id } // exclude self
                    }
                });

                if (conflict) {
                    throw new APIError({ status: 400, message: "A lecture already exists for this classroom, day, and period" });
                }
            }

            const updated = await tx.lecture.update({
                where: { id },
                data
            });

            await createLog(tx, {
                user_id: user.id,
                school_id: user.schoolId!,
                action_type: ACTION_TYPE.UPDATE,
                entity_type: ENTITY_TYPE.LECTURE,
                entity_id: id,
                before_data: existing,
                after_data: updated
            });

            return updated;
        });

        sendResponse(res, 200, "Lecture updated successfully", result);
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
            const existing = await tx.lecture.findFirst({
                where: { id, is_deleted: false, classroom: { school_id: user.schoolId, is_deleted: false } }
            });

            if (!existing) throw new APIError({ status: 404, message: "Lecture not found" });

            const deleted = await tx.lecture.update({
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
                entity_type: ENTITY_TYPE.LECTURE,
                entity_id: id,
                before_data: existing,
                after_data: deleted
            });
        });

        sendResponse(res, 200, "Lecture deleted successfully");
    } catch (error) {
        next(error);
    }
};
