import type { NextFunction, Request, Response } from "express";
import addressSchema, { idParamSchema } from "../validators/commonValidators.js";
import prisma from "../utils/prisma.js";
import APIError from "../utils/APIError.js";
import { sendResponse } from "../utils/sendResponse.js";
import { createSchema, getAllSchema, updateSchema } from "../validators/teacherValidators.js";
import { ACTION_TYPE, createLog } from "../utils/logs.js";
import { ENTITY_TYPE, Prisma } from "@prisma/client";

interface AuthenticatedRequest extends Request {
    user?: { id: number; role: string, schoolId?: number }
}

export const show = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = idParamSchema.parse(req.params);
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const isTeacherExists = await prisma.teacher.findFirst({
            where: { id, school_id: user.schoolId, is_deleted: false },
            select: {
                first_name: true,
                middle_name: true,
                last_name: true,
                type: true,
                department: true,
                qualification: true,
                school_id: true,
                address: true,
            }
        });

        if (!isTeacherExists) throw new APIError({ status: 404, message: "Teacher not found" });

        sendResponse(res, {
            statusCode: 200, data: isTeacherExists
        })
    } catch (error) {
        next(error);
    }
}

export const create = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const payload = createSchema.parse(req.body);
        const user = (req as AuthenticatedRequest).user; // Logged In User

        if (!user?.schoolId) {
            throw new APIError({ status: 400, message: "School ID is required" });
        }

        const isSchoolExists = await prisma.school.findFirst({ where: { id: user.schoolId, is_deleted: false, is_active: true } });
        if (!isSchoolExists) throw new APIError({ status: 404, message: "School does not exists" });

        const isUserExists = await prisma.user.findFirst({ where: { id: payload.user_id, is_deleted: false } });
        if (!isUserExists) throw new APIError({ status: 404, message: "The Linked User does not exists" });

        const teacher = await prisma.$transaction(async (tx) => {
            const address = await tx.address.create({
                data: {
                    street: payload.address.street ?? null,
                    landmark: payload.address.landmark ?? null,
                    city: payload.address.city,
                    state: payload.address.state,
                    pincode: payload.address.pincode,
                    country: payload.address.country,
                }
            });

            const createdTeacher = await tx.teacher.create({
                data: {
                    user_id: payload.user_id,
                    first_name: payload.first_name,
                    last_name: payload.last_name,
                    middle_name: payload.middle_name ?? null,
                    qualification: payload.qualification ?? null,
                    type: payload.type,
                    department: payload.department ?? null,
                    gender: payload.gender,
                    school_id: isSchoolExists.id,
                    address_id: address.id
                }
            });

            await createLog({
                entity_id: createdTeacher.id,
                entity_type: ENTITY_TYPE.TEACHER,
                school_id: isSchoolExists.id,
                after_data: createdTeacher,
                action_type: ACTION_TYPE.CREATE,
                user_id: user.id
            }, tx);

            return createdTeacher;
        })

        sendResponse(res, {
            statusCode: 200,
            message: "Teacher Created Successfully",
            data: teacher
        })

    } catch (error) {
        next(error)
    }
}

export const update = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const payload = updateSchema.parse(req.body);
        const { id } = idParamSchema.parse(req.params);
        const user = (req as AuthenticatedRequest).user;

        const { address, ...teacherPayload } = payload;
        if (!user?.schoolId) throw new APIError({ status: 404, message: "Schoold does not exists" });

        const isSchoolExists = await prisma.school.findFirst({ where: { id: user.schoolId, is_active: true, is_deleted: false } });
        if (!isSchoolExists) throw new APIError({ status: 404, message: "Schoold Does not Exists" });

        if (payload.user_id) {
            const isUserExists = await prisma.user.findFirst({ where: { id: payload.user_id, is_deleted: false } });
            if (!isUserExists) throw new APIError({ status: 404, message: "User does not Exists" });
        }

        const isTeacherExists = await prisma.teacher.findFirst({ where: { id, school_id: user.schoolId, is_deleted: false } });
        if (!isTeacherExists) throw new APIError({ status: 404, message: "Teacher not found" });

        await prisma.$transaction(async (tx) => {
            if (address) {
                const isAddressExists = await tx.address.findFirst({ where: { id: isTeacherExists.address_id } });
                if (!isAddressExists) throw new APIError({ status: 404, message: "Address not found" });

                const addressPayload = Object.fromEntries(
                    Object.entries(address).filter(([, v]) => v !== undefined)
                ) as Prisma.AddressUpdateInput;
                await tx.address.update({ data: addressPayload, where: { id: isAddressExists.id } });
            }

            const teacherData = Object.fromEntries(
                Object.entries(teacherPayload).filter(([, v]) => v !== undefined)
            ) as Prisma.TeacherUpdateInput;
            const updateData = await tx.teacher.update({ data: teacherData, where: { is_deleted: false, id: isTeacherExists.id } });

            await createLog({
                entity_id: isTeacherExists.id,
                entity_type: ENTITY_TYPE.TEACHER,
                action_type: ACTION_TYPE.UPDATE,
                school_id: isTeacherExists.school_id,
                user_id: user.id,
                before_data: isTeacherExists,
                after_data: updateData
            }, tx);
        });

        sendResponse(res, {
            statusCode: 200,
            message: "Teacher Updated Successfully",
        })
    } catch (error) {
        next(error);
    }
}

export const remove = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = idParamSchema.parse(req.params);
        const user = (req as AuthenticatedRequest).user;

        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const isTeacherExists = await prisma.teacher.findFirst({ where: { id, school_id: user.schoolId, is_deleted: false } });
        if (!isTeacherExists) throw new APIError({ status: 404, message: "Teacher not found" });

        await prisma.$transaction(async (tx) => {
            await tx.teacher.update({
                where: { id: isTeacherExists.id },
                data: { is_deleted: true, deleted_at: new Date() }
            });

            await createLog({
                entity_id: isTeacherExists.id,
                entity_type: ENTITY_TYPE.TEACHER,
                action_type: ACTION_TYPE.DELETE,
                school_id: isTeacherExists.school_id,
                user_id: user.id,
                before_data: isTeacherExists,
            }, tx);
        });

        sendResponse(res, { statusCode: 200, message: "Teacher Deleted Successfully" });
    } catch (error) {
        next(error);
    }
}

export const getAllTeachers = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { name } = getAllSchema.parse(req.query);
        const user = (req as AuthenticatedRequest).user;

        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        // Typed as Prisma.TeacherWhereInput → lets us add optional filters dynamically
        const _whereCondition: Prisma.TeacherWhereInput = { is_deleted: false, school_id: user.schoolId };

        if (name) _whereCondition.first_name = { contains: name, mode: "insensitive" };

        const teachers = await prisma.teacher.findMany({
            where: _whereCondition,
            select: {
                id: true,
                first_name: true,
                middle_name: true,
                last_name: true,
                type: true,
                department: true,
                gender: true,
                joining_date: true,
            }
        });

        sendResponse(res, { statusCode: 200, data: teachers });
    } catch (error) {
        next(error);
    }
}