import type { NextFunction, Request, Response } from "express";
import prisma from "../utils/prisma.js";
import APIError from "../utils/APIError.js";
import { sendResponse } from "../utils/sendResponse.js";
import { ACTION_TYPE, createLog } from "../utils/logs.js";
import { ENTITY_TYPE } from "@prisma/client";
import type { BulkBusAttendanceInput } from "../validators/busAttendanceValidators.js";

interface AuthenticatedRequest extends Request {
    user?: { id: number; role: string; schoolId?: number };
}

export const list = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const { date, route_id, student_id, page, limit } = req.query;

        const where: any = {
            school_id: user.schoolId,
            is_deleted: false,
        };

        if (date) where.date = new Date(date as string);
        if (route_id) where.route_id = Number(route_id);
        if (student_id) where.student_id = Number(student_id);

        let queryArgs: any = {
            where,
            include: {
                student: { select: { id: true, first_name: true, last_name: true } },
                route: { select: { id: true, starting_point: true, ending_point: true } },
            },
            orderBy: { date: 'desc' }
        };

        if (page && limit) {
            const pageNumber = Number(page);
            const pageSize = Number(limit);
            queryArgs.skip = (pageNumber - 1) * pageSize;
            queryArgs.take = pageSize;

            const [total, data] = await prisma.$transaction([
                prisma.bus_Attendance.count({ where }),
                prisma.bus_Attendance.findMany(queryArgs)
            ]);

            return sendResponse(res, { statusCode: 200, message: "Bus attendance records retrieved", data: {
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

        const data = await prisma.bus_Attendance.findMany(queryArgs);
        sendResponse(res, { statusCode: 200, message: "Bus attendance records retrieved", data: data });
    } catch (error) {
        next(error);
    }
};

export const bulkCreate = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const data: BulkBusAttendanceInput = req.body;
        const schoolId = user.schoolId;
        const date = new Date(data.date);

        const route = await prisma.route.findFirst({
            where: { id: data.route_id, school_id: schoolId, is_deleted: false }
        });

        if (!route) throw new APIError({ status: 404, message: "Route not found in this school" });

        const studentIds = data.entries.map(e => e.student_id);
        const studentCount = await prisma.student.count({
            where: {
                id: { in: studentIds },
                school_id: schoolId,
                is_deleted: false,
            }
        });

        if (studentCount !== studentIds.length) {
            throw new APIError({ status: 400, message: "Some students do not belong to this school" });
        }

        const result = await prisma.$transaction(async (tx) => {
            const upserts = data.entries.map(entry => {
                return tx.bus_Attendance.upsert({
                    where: {
                        school_id_route_id_student_id_date: {
                            school_id: schoolId,
                            route_id: data.route_id,
                            student_id: entry.student_id,
                            date: date
                        }
                    },
                    update: {
                        boarded: entry.boarded,
                        marked_by: user.id,
                        is_deleted: false,
                        marked_at: new Date()
                    },
                    create: {
                        school_id: schoolId,
                        route_id: data.route_id,
                        student_id: entry.student_id,
                        date: date,
                        boarded: entry.boarded,
                        marked_by: user.id
                    }
                });
            });

            const records = await Promise.all(upserts);

            await createLog({
                user_id: user.id,
                school_id: schoolId,
                action_type: ACTION_TYPE.CREATE,
                entity_type: ENTITY_TYPE.BUS_ATTENDANCE,
                entity_id: records[0]?.id || 0,
                after_data: { count: records.length, date: date, route_id: data.route_id }
            }, tx);

            return records;
        });

        sendResponse(res, { statusCode: 201, message: "Bulk bus attendance marked successfully", data: { count: result.length } });
    } catch (error) {
        next(error);
    }
};
