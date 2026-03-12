import type { NextFunction, Request, Response } from "express";
import { idParamSchema } from "../validators/commonValidators.js";
import prisma from "../utils/prisma.js";
import APIError from "../utils/APIError.js";
import { sendResponse } from "../utils/sendResponse.js";
import { createSchema, updateSchema, listSchema } from "../validators/busValidators.js";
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

        const bus = await prisma.bus.findFirst({
            where: { id, school_id: user.schoolId, is_deleted: false },
            include: { bus_routes: true }
        });

        if (!bus) throw new APIError({ status: 404, message: "Bus not found" });

        sendResponse(res, { statusCode: 200, data: bus });
    } catch (error) {
        next(error);
    }
};

export const list = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const { vehicle_reg_number } = listSchema.parse(req.query);

        const _whereCondition: Prisma.BusWhereInput = { school_id: user.schoolId, is_deleted: false };
        if (vehicle_reg_number) _whereCondition.vehicle_reg_number = { contains: vehicle_reg_number, mode: "insensitive" };

        const buses = await prisma.bus.findMany({
            where: _whereCondition,
            include: { bus_routes: true }
        });

        sendResponse(res, { statusCode: 200, data: buses });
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

        const isRegNumberTaken = await prisma.bus.findFirst({ where: { vehicle_reg_number: payload.vehicle_reg_number, is_deleted: false } });
        if (isRegNumberTaken) throw new APIError({ status: 409, message: "Vehicle registration number already in use" });

        const bus = await prisma.$transaction(async (tx) => {
            const createdBus = await tx.bus.create({
                data: {
                    school_id: isSchoolExists.id,
                    vehicle_reg_number: payload.vehicle_reg_number,
                }
            });

            await createLog({
                entity_id: createdBus.id,
                entity_type: ENTITY_TYPE.BUS,
                action_type: ACTION_TYPE.CREATE,
                school_id: isSchoolExists.id,
                user_id: user.id,
                after_data: createdBus,
            }, tx);

            return createdBus;
        });

        sendResponse(res, { statusCode: 201, message: "Bus created successfully", data: bus });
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

        const isBusExists = await prisma.bus.findFirst({ where: { id, school_id: user.schoolId, is_deleted: false } });
        if (!isBusExists) throw new APIError({ status: 404, message: "Bus not found" });

        if (payload.vehicle_reg_number) {
            const isTaken = await prisma.bus.findFirst({
                where: { vehicle_reg_number: payload.vehicle_reg_number, is_deleted: false, NOT: { id } }
            });
            if (isTaken) throw new APIError({ status: 409, message: "Vehicle registration number already in use" });
        }

        const busData = Object.fromEntries(
            Object.entries(payload).filter(([, v]) => v !== undefined)
        ) as Prisma.BusUpdateInput;

        await prisma.$transaction(async (tx) => {
            const updatedBus = await tx.bus.update({ where: { id: isBusExists.id }, data: busData });

            await createLog({
                entity_id: isBusExists.id,
                entity_type: ENTITY_TYPE.BUS,
                action_type: ACTION_TYPE.UPDATE,
                school_id: isBusExists.school_id,
                user_id: user.id,
                before_data: isBusExists,
                after_data: updatedBus,
            }, tx);
        });

        sendResponse(res, { statusCode: 200, message: "Bus updated successfully" });
    } catch (error) {
        next(error);
    }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = idParamSchema.parse(req.params);
        const user = (req as AuthenticatedRequest).user;

        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const isBusExists = await prisma.bus.findFirst({ where: { id, school_id: user.schoolId, is_deleted: false } });
        if (!isBusExists) throw new APIError({ status: 404, message: "Bus not found" });

        await prisma.$transaction(async (tx) => {
            await tx.bus.update({ where: { id: isBusExists.id }, data: { is_deleted: true, deleted_at: new Date() } });

            await createLog({
                entity_id: isBusExists.id,
                entity_type: ENTITY_TYPE.BUS,
                action_type: ACTION_TYPE.DELETE,
                school_id: isBusExists.school_id,
                user_id: user.id,
                before_data: isBusExists,
            }, tx);
        });

        sendResponse(res, { statusCode: 200, message: "Bus deleted successfully" });
    } catch (error) {
        next(error);
    }
};
