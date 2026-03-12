import type { NextFunction, Request, Response } from "express";
import { idParamSchema } from "../validators/commonValidators.js";
import prisma from "../utils/prisma.js";
import APIError from "../utils/APIError.js";
import { sendResponse } from "../utils/sendResponse.js";
import { createSchema, updateSchema, listSchema } from "../validators/busStaffValidators.js";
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

        const staff = await prisma.bus_Staff.findFirst({
            where: { id, school_id: user.schoolId, is_deleted: false },
            include: { address: true, bus_route: true }
        });

        if (!staff) throw new APIError({ status: 404, message: "Bus staff not found" });

        sendResponse(res, { statusCode: 200, data: staff });
    } catch (error) {
        next(error);
    }
};

export const list = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const { name, staff_type } = listSchema.parse(req.query);

        const _whereCondition: Prisma.Bus_StaffWhereInput = { school_id: user.schoolId, is_deleted: false };
        if (name) _whereCondition.name = { contains: name, mode: "insensitive" };
        if (staff_type) _whereCondition.staff_type = { contains: staff_type, mode: "insensitive" };

        const staffList = await prisma.bus_Staff.findMany({
            where: _whereCondition,
            include: { address: true, bus_route: true }
        });

        sendResponse(res, { statusCode: 200, data: staffList });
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

        const isUserExists = await prisma.user.findFirst({ where: { id: payload.user_id, is_deleted: false } });
        if (!isUserExists) throw new APIError({ status: 404, message: "Linked user does not exist" });

        const isBusRouteExists = await prisma.bus_Routes.findFirst({ where: { id: payload.bus_route_id, is_deleted: false } });
        if (!isBusRouteExists) throw new APIError({ status: 404, message: "Bus route does not exist" });

        const isLicenseTaken = await prisma.bus_Staff.findFirst({ where: { license_number: payload.license_number, is_deleted: false } });
        if (isLicenseTaken) throw new APIError({ status: 409, message: "License number already in use" });

        const staff = await prisma.$transaction(async (tx) => {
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

            const created = await tx.bus_Staff.create({
                data: {
                    name: payload.name,
                    gender: payload.gender,
                    user_id: payload.user_id,
                    school_id: isSchoolExists.id,
                    bus_route_id: payload.bus_route_id,
                    license_number: payload.license_number,
                    license_expiry: payload.license_expiry,
                    staff_type: payload.staff_type,
                    joining_date: payload.joining_date ?? null,
                    address_id: address.id,
                }
            });

            await createLog({
                entity_id: created.id,
                entity_type: ENTITY_TYPE.BUS_STAFF,
                action_type: ACTION_TYPE.CREATE,
                school_id: isSchoolExists.id,
                user_id: user.id,
                after_data: created,
            }, tx);

            return created;
        });

        sendResponse(res, { statusCode: 201, message: "Bus staff created successfully", data: staff });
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

        const isStaffExists = await prisma.bus_Staff.findFirst({ where: { id, school_id: user.schoolId, is_deleted: false } });
        if (!isStaffExists) throw new APIError({ status: 404, message: "Bus staff not found" });

        if (payload.bus_route_id) {
            const route = await prisma.bus_Routes.findFirst({ where: { id: payload.bus_route_id, is_deleted: false } });
            if (!route) throw new APIError({ status: 404, message: "Bus route not found" });
        }

        if (payload.license_number) {
            const isTaken = await prisma.bus_Staff.findFirst({
                where: { license_number: payload.license_number, is_deleted: false, NOT: { id } }
            });
            if (isTaken) throw new APIError({ status: 409, message: "License number already in use" });
        }

        const { address, ...staffPayload } = payload;

        await prisma.$transaction(async (tx) => {
            if (address) {
                const addressData = Object.fromEntries(
                    Object.entries(address).filter(([, v]) => v !== undefined)
                ) as Prisma.AddressUpdateInput;
                await tx.address.update({ where: { id: isStaffExists.address_id }, data: addressData });
            }

            const staffData = Object.fromEntries(
                Object.entries(staffPayload).filter(([, v]) => v !== undefined)
            ) as Prisma.Bus_StaffUpdateInput;

            const updated = await tx.bus_Staff.update({ where: { id: isStaffExists.id }, data: staffData });

            await createLog({
                entity_id: isStaffExists.id,
                entity_type: ENTITY_TYPE.BUS,
                action_type: ACTION_TYPE.UPDATE,
                school_id: isStaffExists.school_id,
                user_id: user.id,
                before_data: isStaffExists,
                after_data: updated,
            }, tx);
        });

        sendResponse(res, { statusCode: 200, message: "Bus staff updated successfully" });
    } catch (error) {
        next(error);
    }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = idParamSchema.parse(req.params);
        const user = (req as AuthenticatedRequest).user;

        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const isStaffExists = await prisma.bus_Staff.findFirst({ where: { id, school_id: user.schoolId, is_deleted: false } });
        if (!isStaffExists) throw new APIError({ status: 404, message: "Bus staff not found" });

        await prisma.$transaction(async (tx) => {
            await tx.bus_Staff.update({ where: { id: isStaffExists.id }, data: { is_deleted: true, deleted_at: new Date() } });

            await createLog({
                entity_id: isStaffExists.id,
                entity_type: ENTITY_TYPE.BUS,
                action_type: ACTION_TYPE.DELETE,
                school_id: isStaffExists.school_id,
                user_id: user.id,
                before_data: isStaffExists,
            }, tx);
        });

        sendResponse(res, { statusCode: 200, message: "Bus staff deleted successfully" });
    } catch (error) {
        next(error);
    }
};
