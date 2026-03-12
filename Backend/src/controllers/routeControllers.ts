import type { NextFunction, Request, Response } from "express";
import { idParamSchema } from "../validators/commonValidators.js";
import prisma from "../utils/prisma.js";
import APIError from "../utils/APIError.js";
import { sendResponse } from "../utils/sendResponse.js";
import { createSchema, updateSchema, listSchema } from "../validators/routeValidators.js";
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

        const route = await prisma.route.findFirst({
            where: { id, school_id: user.schoolId, is_deleted: false },
            include: { bus_routes: { where: { is_deleted: false }, include: { bus: true } } }
        });

        if (!route) throw new APIError({ status: 404, message: "Route not found" });

        sendResponse(res, { statusCode: 200, data: route });
    } catch (error) {
        next(error);
    }
};

export const list = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const { starting_point, ending_point } = listSchema.parse(req.query);

        const _whereCondition: Prisma.RouteWhereInput = { school_id: user.schoolId, is_deleted: false };
        if (starting_point) _whereCondition.starting_point = { contains: starting_point, mode: "insensitive" };
        if (ending_point) _whereCondition.ending_point = { contains: ending_point, mode: "insensitive" };

        const routes = await prisma.route.findMany({ where: _whereCondition });

        sendResponse(res, { statusCode: 200, data: routes });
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

        const route = await prisma.$transaction(async (tx) => {
            const created = await tx.route.create({
                data: {
                    ...payload,
                    school_id: isSchoolExists.id,
                },
            });

            await createLog({
                entity_id: created.id,
                entity_type: ENTITY_TYPE.ROUTE,
                action_type: ACTION_TYPE.CREATE,
                school_id: isSchoolExists.id,
                user_id: user.id,
                after_data: created,
            }, tx);

            return created;
        });

        sendResponse(res, { statusCode: 201, message: "Route created successfully", data: route });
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

        const isRouteExists = await prisma.route.findFirst({ where: { id, school_id: user.schoolId, is_deleted: false } });
        if (!isRouteExists) throw new APIError({ status: 404, message: "Route not found" });

        const routeData = Object.fromEntries(
            Object.entries(payload).filter(([, v]) => v !== undefined)
        ) as Prisma.RouteUpdateInput;

        await prisma.$transaction(async (tx) => {
            const updated = await tx.route.update({ where: { id: isRouteExists.id }, data: routeData });

            await createLog({
                entity_id: isRouteExists.id,
                entity_type: ENTITY_TYPE.ROUTE,
                action_type: ACTION_TYPE.UPDATE,
                school_id: user.schoolId!,
                user_id: user.id,
                before_data: isRouteExists,
                after_data: updated,
            }, tx);
        });

        sendResponse(res, { statusCode: 200, message: "Route updated successfully" });
    } catch (error) {
        next(error);
    }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = idParamSchema.parse(req.params);
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const isRouteExists = await prisma.route.findFirst({ where: { id, school_id: user.schoolId, is_deleted: false } });
        if (!isRouteExists) throw new APIError({ status: 404, message: "Route not found" });

        await prisma.$transaction(async (tx) => {
            await tx.route.update({ where: { id: isRouteExists.id }, data: { is_deleted: true, deleted_at: new Date() } });

            await createLog({
                entity_id: isRouteExists.id,
                entity_type: ENTITY_TYPE.ROUTE,
                action_type: ACTION_TYPE.DELETE,
                school_id: user.schoolId!,
                user_id: user.id,
                before_data: isRouteExists,
            }, tx);
        });

        sendResponse(res, { statusCode: 200, message: "Route deleted successfully" });
    } catch (error) {
        next(error);
    }
};
