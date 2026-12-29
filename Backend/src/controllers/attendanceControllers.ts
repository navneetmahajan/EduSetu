import type { NextFunction, Request, Response } from "express";
import prisma from "../utils/prisma.js";
import APIError from "../utils/APIError.js";
import { sendResponse } from "../utils/sendResponse.js";
import { ACTION_TYPE, createLog } from "../utils/logs.js";
import { ENTITY_TYPE } from "@prisma/client";
import type { BulkCreateInput, CreateAttendanceInput, UpdateAttendanceInput } from "../validators/attendanceValidators.js";

interface AuthenticatedRequest extends Request {
    user?: { id: number; role: string; schoolId?: number };
}

export const show = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const id = Number(req.params.id);

        const attendance = await prisma.attendance.findFirst({
            where: {
                id,
                school_id: user.schoolId,
                is_deleted: false,
            },
            include: {
                student: { select: { id: true, first_name: true, last_name: true } },
                teacher: { select: { id: true, first_name: true, last_name: true } },
            }
        });

        if (!attendance) {
            throw new APIError({ status: 404, message: "Attendance record not found" });
        }

        sendResponse(res, { statusCode: 200, message: "Attendance retrieved successfully", data: attendance });
    } catch (error) {
        next(error);
    }
};

export const list = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const { date, date_from, date_to, student_id, teacher_id, classroom_id, type, status, page, limit } = req.query;

        const where: any = {
            school_id: user.schoolId,
            is_deleted: false,
        };

        if (date) where.date = new Date(date as string);
        if (date_from || date_to) {
            where.date = {};
            if (date_from) where.date.gte = new Date(date_from as string);
            if (date_to) where.date.lte = new Date(date_to as string);
        }
        if (student_id) where.student_id = Number(student_id);
        if (teacher_id) where.teacher_id = Number(teacher_id);
        if (type) where.type = type;
        if (status) where.status = status;

        if (classroom_id) {
            where.student = {
                classroom_id: Number(classroom_id),
                is_deleted: false
            };
        }

        let queryArgs: any = {
            where,
            include: {
                student: { select: { id: true, first_name: true, last_name: true } },
                teacher: { select: { id: true, first_name: true, last_name: true } },
            },
            orderBy: { date: 'desc' }
        };

        if (page && limit) {
            const pageNumber = Number(page);
            const pageSize = Number(limit);
            queryArgs.skip = (pageNumber - 1) * pageSize;
            queryArgs.take = pageSize;

            const [total, data] = await prisma.$transaction([
                prisma.attendance.count({ where }),
                prisma.attendance.findMany(queryArgs)
            ]);

            return sendResponse(res, { statusCode: 200, message: "Attendance records retrieved", data: {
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

        const data = await prisma.attendance.findMany(queryArgs);
        sendResponse(res, { statusCode: 200, message: "Attendance records retrieved", data: data });
    } catch (error) {
        next(error);
    }
};

export const create = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const data: CreateAttendanceInput = req.body;

        if (data.student_id) {
            const student = await prisma.student.findFirst({
                where: { id: data.student_id, school_id: user.schoolId!, is_deleted: false }
            });
            if (!student) throw new APIError({ status: 404, message: "Student not found in this school" });
        }

        if (data.teacher_id) {
            const teacher = await prisma.teacher.findFirst({
                where: { id: data.teacher_id, school_id: user.schoolId!, is_deleted: false }
            });
            if (!teacher) throw new APIError({ status: 404, message: "Teacher not found in this school" });
        }

        const result = await prisma.$transaction(async (tx) => {
            const criteria = {
                school_id: user.schoolId!,
                date: new Date(data.date),
                type: data.type,
                ...(data.student_id && { student_id: data.student_id }),
                ...(data.teacher_id && { teacher_id: data.teacher_id })
            };

            const existing = await tx.attendance.findFirst({ where: criteria });

            let attendanceRecord;

            if (existing) {
                attendanceRecord = await tx.attendance.update({
                    where: { id: existing.id },
                    data: {
                        status: data.status,
                        notes: data.notes ?? null,
                        marked_by: user.id,
                        is_deleted: false
                    }
                });

                await createLog({
                    user_id: user.id,
                    school_id: user.schoolId!,
                    action_type: ACTION_TYPE.UPDATE,
                    entity_type: ENTITY_TYPE.ATTENDANCE,
                    entity_id: attendanceRecord.id,
                    before_data: existing,
                    after_data: attendanceRecord
                }, tx);
            } else {
                attendanceRecord = await tx.attendance.create({
                    data: {
                        school_id: user.schoolId!,
                        date: new Date(data.date),
                        type: data.type,
                        student_id: data.student_id ?? null,
                        teacher_id: data.teacher_id ?? null,
                        status: data.status,
                        notes: data.notes ?? null,
                        marked_by: user.id
                    }
                });

                await createLog({
                    user_id: user.id,
                    school_id: user.schoolId!,
                    action_type: ACTION_TYPE.CREATE,
                    entity_type: ENTITY_TYPE.ATTENDANCE,
                    entity_id: attendanceRecord.id,
                    after_data: attendanceRecord
                }, tx);
            }

            return attendanceRecord;
        });

        sendResponse(res, { statusCode: 201, message: "Attendance marked successfully", data: result });
    } catch (error) {
        next(error);
    }
};

export const bulkCreate = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const data: BulkCreateInput = req.body;
        const schoolId = user.schoolId;
        const date = new Date(data.date);

        if (data.type === 'STUDENT') {
            const studentIds = data.entries.map(e => e.student_id!).filter(Boolean);
            const count = await prisma.student.count({
                where: {
                    id: { in: studentIds },
                    school_id: schoolId,
                    is_deleted: false,
                    ...(data.classroom_id && { classroom_id: data.classroom_id })
                }
            });
            if (count !== studentIds.length) {
                throw new APIError({ status: 400, message: "Some students do not belong to this school or specified classroom" });
            }
        } else {
            const teacherIds = data.entries.map(e => e.teacher_id!).filter(Boolean);
            const count = await prisma.teacher.count({
                where: {
                    id: { in: teacherIds },
                    school_id: schoolId,
                    is_deleted: false
                }
            });
            if (count !== teacherIds.length) {
                throw new APIError({ status: 400, message: "Some teachers do not belong to this school" });
            }
        }

        const result = await prisma.$transaction(async (tx) => {
            const upserts = data.entries.map(entry => {
                const uniqueCriteria = {
                    school_id: schoolId,
                    date: date,
                    type: data.type,
                    ...(entry.student_id && { student_id: entry.student_id }),
                    ...(entry.teacher_id && { teacher_id: entry.teacher_id })
                };

                return tx.attendance.upsert({
                    where: data.type === 'STUDENT'
                        ? { school_id_date_student_id_type: { school_id: schoolId, date: date, student_id: entry.student_id!, type: 'STUDENT' } }
                        : { school_id_date_teacher_id_type: { school_id: schoolId, date: date, teacher_id: entry.teacher_id!, type: 'TEACHER' } },
                    update: {
                        status: entry.status,
                        notes: entry.notes ?? null,
                        marked_by: user.id,
                        is_deleted: false
                    },
                    create: {
                        ...uniqueCriteria,
                        status: entry.status,
                        notes: entry.notes ?? null,
                        marked_by: user.id
                    }
                });
            });

            const records = await Promise.all(upserts);

            await createLog({
                user_id: user.id,
                school_id: schoolId,
                action_type: ACTION_TYPE.CREATE,
                entity_type: ENTITY_TYPE.ATTENDANCE,
                entity_id: records[0]?.id || 0,
                after_data: { count: records.length, date: date, type: data.type }
            }, tx);

            return records;
        });

        sendResponse(res, { statusCode: 201, message: "Bulk attendance marked successfully", data: { count: result.length } });
    } catch (error) {
        next(error);
    }
};

export const update = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const id = Number(req.params.id);
        const data: UpdateAttendanceInput = req.body;

        const result = await prisma.$transaction(async (tx) => {
            const existing = await tx.attendance.findFirst({
                where: { id, school_id: user.schoolId!, is_deleted: false }
            });

            if (!existing) throw new APIError({ status: 404, message: "Attendance record not found" });

            const updated = await tx.attendance.update({
                where: { id },
                data: {
                    ...(data.status !== undefined && { status: data.status }),
                    ...(data.notes !== undefined && { notes: data.notes })
                }
            });

            await createLog({
                user_id: user.id,
                school_id: user.schoolId!,
                action_type: ACTION_TYPE.UPDATE,
                entity_type: ENTITY_TYPE.ATTENDANCE,
                entity_id: id,
                before_data: existing,
                after_data: updated
            }, tx);

            return updated;
        });

        sendResponse(res, { statusCode: 200, message: "Attendance updated successfully", data: result });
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
            const existing = await tx.attendance.findFirst({
                where: { id, school_id: user.schoolId!, is_deleted: false }
            });

            if (!existing) throw new APIError({ status: 404, message: "Attendance record not found" });

            const deleted = await tx.attendance.update({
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
                entity_type: ENTITY_TYPE.ATTENDANCE,
                entity_id: id,
                before_data: existing,
                after_data: deleted
            }, tx);
        });

        sendResponse(res, { statusCode: 200, message: "Attendance record deleted successfully" });
    } catch (error) {
        next(error);
    }
};
