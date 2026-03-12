import type { NextFunction, Request, Response } from "express";
import { idParamSchema } from "../validators/commonValidators.js";
import prisma from "../utils/prisma.js";
import APIError from "../utils/APIError.js";
import { sendResponse } from "../utils/sendResponse.js";
import { createSchema, updateSchema, listSchema } from "../validators/parentValidators.js";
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

        const parent = await prisma.parent_Profile.findFirst({
            where: {
                id,
                student_relationships: { some: { school_id: user.schoolId, is_deleted: false } }
            },
            include: {
                address: true,
                student_relationships: {
                    where: { school_id: user.schoolId, is_deleted: false },
                    include: {
                        student: { select: { first_name: true, last_name: true, id: true } }
                    }
                }
            }
        });

        if (!parent) throw new APIError({ status: 404, message: "Parent not found" });

        sendResponse(res, { statusCode: 200, data: parent });
    } catch (error) {
        next(error);
    }
};

export const list = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const { name } = listSchema.parse(req.query);

        const _whereCondition: Prisma.Parent_ProfileWhereInput = {
            student_relationships: { some: { school_id: user.schoolId, is_deleted: false } }
        };
        if (name) _whereCondition.name = { contains: name, mode: "insensitive" };

        const parents = await prisma.parent_Profile.findMany({
            where: _whereCondition,
            include: { address: true }
        });

        sendResponse(res, { statusCode: 200, data: parents });
    } catch (error) {
        next(error);
    }
};

export const create = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const payload = createSchema.parse(req.body);
        const user = (req as AuthenticatedRequest).user;

        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        if (payload.user_id) {
            const isUserExists = await prisma.user.findFirst({ where: { id: payload.user_id, is_deleted: false } });
            if (!isUserExists) throw new APIError({ status: 404, message: "Linked user does not exist" });
        }

        const isMobileTaken = await prisma.parent_Profile.findFirst({
            where: { country_code: payload.country_code, mobile_number: payload.mobile_number }
        });
        if (isMobileTaken) throw new APIError({ status: 409, message: "A parent with this mobile number already exists" });

        const parent = await prisma.$transaction(async (tx) => {
            let address_id: number | undefined;

            if (payload.address) {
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
                address_id = address.id;
            }

            const created = await tx.parent_Profile.create({
                data: {
                    name: payload.name,
                    gender: payload.gender,
                    occupation: payload.occupation,
                    country_code: payload.country_code,
                    mobile_number: payload.mobile_number,
                    email: payload.email ?? null,
                    user_id: payload.user_id ?? null,
                    address_id: address_id ?? null,
                }
            });

            await createLog({
                entity_id: created.id,
                entity_type: ENTITY_TYPE.PARENT,
                action_type: ACTION_TYPE.CREATE,
                school_id: user.schoolId!,
                user_id: user.id,
                after_data: created,
            }, tx);

            return created;
        });

        sendResponse(res, { statusCode: 201, message: "Parent profile created successfully", data: parent });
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

        const isParentExists = await prisma.parent_Profile.findFirst({
            where: { id, student_relationships: { some: { school_id: user.schoolId, is_deleted: false } } }
        });
        if (!isParentExists) throw new APIError({ status: 404, message: "Parent not found" });

        const { address, ...parentPayload } = payload;

        await prisma.$transaction(async (tx) => {
            if (address && isParentExists.address_id) {
                const addressData = Object.fromEntries(
                    Object.entries(address).filter(([, v]) => v !== undefined)
                ) as Prisma.AddressUpdateInput;
                await tx.address.update({ where: { id: isParentExists.address_id }, data: addressData });
            }

            const parentData = Object.fromEntries(
                Object.entries(parentPayload).filter(([, v]) => v !== undefined)
            ) as Prisma.Parent_ProfileUpdateInput;

            const updated = await tx.parent_Profile.update({ where: { id: isParentExists.id }, data: parentData });

            await createLog({
                entity_id: isParentExists.id,
                entity_type: ENTITY_TYPE.PARENT,
                action_type: ACTION_TYPE.UPDATE,
                school_id: user.schoolId!,
                user_id: user.id,
                before_data: isParentExists,
                after_data: updated,
            }, tx);
        });

        sendResponse(res, { statusCode: 200, message: "Parent profile updated successfully" });
    } catch (error) {
        next(error);
    }
};
