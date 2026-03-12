import type { NextFunction, Request, Response } from "express";
import { idParamSchema } from "../validators/commonValidators.js";
import prisma from "../utils/prisma.js";
import APIError from "../utils/APIError.js";
import { sendResponse } from "../utils/sendResponse.js";
import { createSchema, updateSchema, listSchema } from "../validators/studentValidators.js";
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

        const student = await prisma.student.findFirst({
            where: { id, school_id: user.schoolId, is_deleted: false },
            include: {
                address: true,
                classroom: { select: { id: true, name: true, section: true } },
                bus: { select: { id: true, vehicle_reg_number: true } },
                parent_relationships: {
                    where: { is_deleted: false },
                    include: { parent_profile: { select: { id: true, name: true, mobile_number: true } } }
                }
            }
        });

        if (!student) throw new APIError({ status: 404, message: "Student not found" });

        sendResponse(res, { statusCode: 200, data: student });
    } catch (error) {
        next(error);
    }
};

export const list = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const { name, gender, classroom_id } = listSchema.parse(req.query);

        const _whereCondition: Prisma.StudentWhereInput = { school_id: user.schoolId, is_deleted: false };
        if (name) _whereCondition.first_name = { contains: name, mode: "insensitive" };
        if (gender) _whereCondition.gender = gender;
        if (classroom_id) _whereCondition.classroom_id = classroom_id;

        const students = await prisma.student.findMany({
            where: _whereCondition,
            select: {
                id: true,
                admission_number: true,
                first_name: true,
                middle_name: true,
                last_name: true,
                gender: true,
                date_of_birth: true,
                classroom: { select: { name: true, section: true } },
            }
        });

        sendResponse(res, { statusCode: 200, data: students });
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

        const isClassroomExists = await prisma.classroom.findFirst({ where: { id: payload.classroom_id, is_deleted: false, school_id: isSchoolExists.id } });
        if (!isClassroomExists) throw new APIError({ status: 404, message: "Classroom not found in this school" });

        if (payload.bus_id) {
            const isBusExists = await prisma.bus.findFirst({ where: { id: payload.bus_id, is_deleted: false, school_id: isSchoolExists.id } });
            if (!isBusExists) throw new APIError({ status: 404, message: "Bus not found in this school" });
        }

        const isDuplicate = await prisma.student.findFirst({
            where: { school_id: isSchoolExists.id, admission_number: payload.admission_number, is_deleted: false }
        });
        if (isDuplicate) throw new APIError({ status: 409, message: "Admission number already exists in this school" });

        const student = await prisma.$transaction(async (tx) => {
            const address = await tx.address.create({
                data: {
                    street: payload.address.street ?? null,
                    landmark: payload.address.landmark ?? null,
                    city: payload.address.city,
                    state: payload.address.state,
                    pincode: payload.address.pincode,
                    country: payload.address.country,
                    is_primary: true,
                }
            });

            const created = await tx.student.create({
                data: {
                    admission_number: payload.admission_number,
                    first_name: payload.first_name,
                    middle_name: payload.middle_name ?? null,
                    last_name: payload.last_name,
                    date_of_birth: payload.date_of_birth,
                    gender: payload.gender,
                    blood_group: payload.blood_group ?? null,
                    school_id: isSchoolExists.id,
                    classroom_id: payload.classroom_id,
                    bus_id: payload.bus_id ?? null,
                    admission_date: payload.admission_date ?? null,
                    joining_date: payload.joining_date ?? null,
                    address_id: address.id,
                }
            });

            await createLog({
                entity_id: created.id,
                entity_type: ENTITY_TYPE.STUDENT,
                action_type: ACTION_TYPE.CREATE,
                school_id: isSchoolExists.id,
                user_id: user.id,
                after_data: created,
            }, tx);

            return created;
        });

        sendResponse(res, { statusCode: 201, message: "Student created successfully", data: student });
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

        const isStudentExists = await prisma.student.findFirst({ where: { id, school_id: user.schoolId, is_deleted: false } });
        if (!isStudentExists) throw new APIError({ status: 404, message: "Student not found" });

        if (payload.classroom_id) {
            const isClassroomExists = await prisma.classroom.findFirst({ where: { id: payload.classroom_id, school_id: user.schoolId, is_deleted: false } });
            if (!isClassroomExists) throw new APIError({ status: 404, message: "Classroom not found" });
        }

        if (payload.bus_id) {
            const isBusExists = await prisma.bus.findFirst({ where: { id: payload.bus_id, school_id: user.schoolId, is_deleted: false } });
            if (!isBusExists) throw new APIError({ status: 404, message: "Bus not found" });
        }

        const { address, ...studentPayload } = payload;

        await prisma.$transaction(async (tx) => {
            if (address && isStudentExists.address_id) {
                const addressData = Object.fromEntries(
                    Object.entries(address).filter(([, v]) => v !== undefined)
                ) as Prisma.AddressUpdateInput;
                await tx.address.update({ where: { id: isStudentExists.address_id }, data: addressData });
            }

            const studentData = Object.fromEntries(
                Object.entries(studentPayload).filter(([, v]) => v !== undefined)
            ) as Prisma.StudentUpdateInput;

            const updated = await tx.student.update({ where: { id: isStudentExists.id }, data: studentData });

            await createLog({
                entity_id: isStudentExists.id,
                entity_type: ENTITY_TYPE.STUDENT,
                action_type: ACTION_TYPE.UPDATE,
                school_id: isStudentExists.school_id,
                user_id: user.id,
                before_data: isStudentExists,
                after_data: updated,
            }, tx);
        });

        sendResponse(res, { statusCode: 200, message: "Student updated successfully" });
    } catch (error) {
        next(error);
    }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = idParamSchema.parse(req.params);
        const user = (req as AuthenticatedRequest).user;

        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const isStudentExists = await prisma.student.findFirst({ where: { id, school_id: user.schoolId, is_deleted: false } });
        if (!isStudentExists) throw new APIError({ status: 404, message: "Student not found" });

        await prisma.$transaction(async (tx) => {
            await tx.student.update({ where: { id: isStudentExists.id }, data: { is_deleted: true, deleted_at: new Date() } });

            await createLog({
                entity_id: isStudentExists.id,
                entity_type: ENTITY_TYPE.STUDENT,
                action_type: ACTION_TYPE.DELETE,
                school_id: isStudentExists.school_id,
                user_id: user.id,
                before_data: isStudentExists,
            }, tx);
        });

        sendResponse(res, { statusCode: 200, message: "Student deleted successfully" });
    } catch (error) {
        next(error);
    }
};
