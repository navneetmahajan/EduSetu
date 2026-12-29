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

        const marks = await prisma.student_Marks.findFirst({
            where: {
                id,
                is_deleted: false,
                student: { school_id: user.schoolId!, is_deleted: false }
            },
            include: {
                student: { select: { id: true, first_name: true, last_name: true } },
                subject: { select: { id: true, subject_catalog: { select: { name: true } } } },
                exam: { select: { id: true, name: true, exam_type: true } },
            }
        });

        if (!marks) {
            throw new APIError({ status: 404, message: "Marks record not found" });
        }

        sendResponse(res, { statusCode: 200, message: "Marks retrieved successfully", data: marks });
    } catch (error) {
        next(error);
    }
};

export const list = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const { exam_id, subject_id, student_id, classroom_id, page, limit } = req.query;

        const where: any = {
            is_deleted: false,
            student: { school_id: user.schoolId!, is_deleted: false }
        };

        if (exam_id) where.exam_id = Number(exam_id);
        if (subject_id) where.subject_id = Number(subject_id);
        if (student_id) where.student_id = Number(student_id);
        if (classroom_id) {
            where.student.classroom_id = Number(classroom_id);
        }

        let queryArgs: any = {
            where,
            include: {
                student: { select: { id: true, first_name: true, last_name: true } },
                subject: { select: { id: true, subject_catalog: { select: { name: true } } } },
                exam: { select: { id: true, name: true, exam_type: true } },
            },
            orderBy: { created_at: 'desc' }
        };

        if (page && limit) {
            const pageNumber = Number(page);
            const pageSize = Number(limit);
            queryArgs.skip = (pageNumber - 1) * pageSize;
            queryArgs.take = pageSize;

            const [total, data] = await prisma.$transaction([
                prisma.student_Marks.count({ where }),
                prisma.student_Marks.findMany(queryArgs)
            ]);

            return sendResponse(res, { statusCode: 200, message: "Marks retrieved", data: {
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

        const data = await prisma.student_Marks.findMany(queryArgs);
        sendResponse(res, { statusCode: 200, message: "Marks retrieved", data: data });
    } catch (error) {
        next(error);
    }
};

export const create = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const data = req.body;

        const exam = await prisma.exam.findFirst({ where: { id: data.exam_id, school_id: user.schoolId!, is_deleted: false } });
        if (!exam) throw new APIError({ status: 404, message: "Exam not found in this school" });

        const subject = await prisma.subject.findFirst({
            where: {
                id: data.subject_id,
                is_deleted: false,
                class: { school_id: user.schoolId!, is_deleted: false }
            }
        });
        if (!subject) throw new APIError({ status: 404, message: "Subject not found in this school" });

        const student = await prisma.student.findFirst({ where: { id: data.student_id, school_id: user.schoolId!, is_deleted: false } });
        if (!student) throw new APIError({ status: 404, message: "Student not found in this school" });

        const percentage = (data.marks_obtained / data.total_marks) * 100;

        const result = await prisma.$transaction(async (tx) => {
            const marks = await tx.student_Marks.create({
                data: {
                    exam_id: data.exam_id,
                    subject_id: data.subject_id,
                    student_id: data.student_id,
                    total_marks: data.total_marks,
                    marks_obtained: data.marks_obtained,
                    percentage
                }
            });

            await createLog({
                user_id: user.id,
                school_id: user.schoolId!,
                action_type: ACTION_TYPE.CREATE,
                entity_type: ENTITY_TYPE.MARKS,
                entity_id: marks.id,
                after_data: marks
            }, tx);

            return marks;
        });

        sendResponse(res, { statusCode: 201, message: "Marks created successfully", data: result });
    } catch (error) {
        next(error);
    }
};

export const bulkCreate = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const data = req.body;

        const exam = await prisma.exam.findFirst({ where: { id: data.exam_id, school_id: user.schoolId!, is_deleted: false } });
        if (!exam) throw new APIError({ status: 404, message: "Exam not found in this school" });

        const subject = await prisma.subject.findFirst({
            where: {
                id: data.subject_id,
                is_deleted: false,
                class: { school_id: user.schoolId!, is_deleted: false }
            }
        });
        if (!subject) throw new APIError({ status: 404, message: "Subject not found in this school" });

        const studentIds = data.entries.map((e: any) => e.student_id);
        const studentCount = await prisma.student.count({
            where: {
                id: { in: studentIds },
                school_id: user.schoolId,
                is_deleted: false
            }
        });

        if (studentCount !== studentIds.length) {
            throw new APIError({ status: 400, message: "Some students do not belong to this school" });
        }

        const result = await prisma.$transaction(async (tx) => {
            const promises = data.entries.map((entry: any) => {
                const percentage = (entry.marks_obtained / entry.total_marks) * 100;
                return tx.student_Marks.upsert({
                    where: {
                        exam_id_subject_id_student_id: {
                            exam_id: data.exam_id,
                            subject_id: data.subject_id,
                            student_id: entry.student_id
                        }
                    },
                    update: {
                        total_marks: entry.total_marks,
                        marks_obtained: entry.marks_obtained,
                        percentage,
                        is_deleted: false
                    },
                    create: {
                        exam_id: data.exam_id,
                        subject_id: data.subject_id,
                        student_id: entry.student_id,
                        total_marks: entry.total_marks,
                        marks_obtained: entry.marks_obtained,
                        percentage
                    }
                });
            });

            const records = await Promise.all(promises);

            await createLog({
                user_id: user.id,
                school_id: user.schoolId!,
                action_type: ACTION_TYPE.CREATE,
                entity_type: ENTITY_TYPE.MARKS,
                entity_id: records[0]?.id || 0,
                after_data: { bulk_count: records.length, exam_id: data.exam_id, subject_id: data.subject_id }
            }, tx);

            return records;
        });

        sendResponse(res, { statusCode: 201, message: "Bulk marks created successfully", data: { count: result.length } });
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
            const existing = await tx.student_Marks.findFirst({
                where: { id, is_deleted: false, student: { school_id: user.schoolId!, is_deleted: false } }
            });

            if (!existing) throw new APIError({ status: 404, message: "Marks record not found" });

            const newTotalMarks = data.total_marks ?? existing.total_marks;
            const newMarksObtained = data.marks_obtained ?? existing.marks_obtained;

            if (newMarksObtained > newTotalMarks) {
                throw new APIError({ status: 400, message: "Marks obtained cannot exceed total marks" });
            }

            const percentage = (newMarksObtained / newTotalMarks) * 100;

            const updated = await tx.student_Marks.update({
                where: { id },
                data: {
                    ...data,
                    percentage
                }
            });

            await createLog({
                user_id: user.id,
                school_id: user.schoolId!,
                action_type: ACTION_TYPE.UPDATE,
                entity_type: ENTITY_TYPE.MARKS,
                entity_id: id,
                before_data: existing,
                after_data: updated
            }, tx);

            return updated;
        });

        sendResponse(res, { statusCode: 200, message: "Marks updated successfully", data: result });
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
            const existing = await tx.student_Marks.findFirst({
                where: { id, is_deleted: false, student: { school_id: user.schoolId!, is_deleted: false } }
            });

            if (!existing) throw new APIError({ status: 404, message: "Marks record not found" });

            const deleted = await tx.student_Marks.update({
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
                entity_type: ENTITY_TYPE.MARKS,
                entity_id: id,
                before_data: existing,
                after_data: deleted
            }, tx);
        });

        sendResponse(res, { statusCode: 200, message: "Marks deleted successfully" });
    } catch (error) {
        next(error);
    }
};
