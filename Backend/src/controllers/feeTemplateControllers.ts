import type { NextFunction, Request, Response } from "express";
import { idParamSchema } from "../validators/commonValidators.js";
import prisma from "../utils/prisma.js";
import APIError from "../utils/APIError.js";
import { sendResponse } from "../utils/sendResponse.js";
import { createSchema, updateSchema, listSchema } from "../validators/feeTemplateValidators.js";
import { ACTION_TYPE, createLog } from "../utils/logs.js";
import { ENTITY_TYPE, Prisma } from "@prisma/client";
import { paginate } from "../utils/paginate.js";

interface AuthenticatedRequest extends Request {
    user?: { id: number; role: string; schoolId?: number };
}

export const show = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = idParamSchema.parse(req.params);
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const template = await prisma.fee_Template.findFirst({
            where: { id, school_id: user.schoolId, is_deleted: false },
            include: {
                components: { where: { is_deleted: false } },
                installments: { where: { is_deleted: false }, orderBy: { due_date: 'asc' } },
            },
        });

        if (!template) throw new APIError({ status: 404, message: "Fee template not found" });

        sendResponse(res, { statusCode: 200, data: template });
    } catch (error) {
        next(error);
    }
};

export const list = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const { academic_year, is_active } = listSchema.parse(req.query);

        const _whereCondition: Prisma.Fee_TemplateWhereInput = { school_id: user.schoolId, is_deleted: false };
        if (academic_year) _whereCondition.academic_year = academic_year;
        if (is_active !== undefined) _whereCondition.is_active = is_active;

        const result = await paginate('fee_Template', req.query as Record<string, unknown>, {
            where: _whereCondition,
        });

        sendResponse(res, { statusCode: 200, data: result });
    } catch (error) {
        next(error);
    }
};

export const create = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const payload = createSchema.parse(req.body);
        const user = (req as AuthenticatedRequest).user;

        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const isDuplicate = await prisma.fee_Template.findFirst({
            where: { school_id: user.schoolId, name: payload.name, academic_year: payload.academic_year, is_deleted: false },
        });
        if (isDuplicate) throw new APIError({ status: 409, message: "A fee template with this name and academic year already exists" });

        const template = await prisma.$transaction(async (tx) => {
            const created = await tx.fee_Template.create({
                data: {
                    school_id: user.schoolId!,
                    name: payload.name,
                    academic_year: payload.academic_year,
                    description: payload.description ?? null,
                },
            });

            await tx.fee_Component.createMany({
                data: payload.components.map(c => ({
                    template_id: created.id,
                    name: c.name,
                    amount: c.amount,
                })),
            });

            await tx.fee_Installment.createMany({
                data: payload.installments.map(i => ({
                    template_id: created.id,
                    label: i.label,
                    due_date: i.due_date,
                })),
            });

            await createLog({
                entity_id: created.id,
                entity_type: ENTITY_TYPE.FEE_TEMPLATE,
                action_type: ACTION_TYPE.CREATE,
                school_id: user.schoolId!,
                user_id: user.id,
                after_data: created,
            }, tx);

            return created;
        });

        sendResponse(res, { statusCode: 201, message: "Fee template created successfully", data: template });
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

        const isTemplateExists = await prisma.fee_Template.findFirst({
            where: { id, school_id: user.schoolId, is_deleted: false },
        });
        if (!isTemplateExists) throw new APIError({ status: 404, message: "Fee template not found" });

        if (payload.name || payload.academic_year) {
            const checkName = payload.name ?? isTemplateExists.name;
            const checkYear = payload.academic_year ?? isTemplateExists.academic_year;
            const isDuplicate = await prisma.fee_Template.findFirst({
                where: {
                    school_id: user.schoolId,
                    name: checkName,
                    academic_year: checkYear,
                    is_deleted: false,
                    NOT: { id },
                },
            });
            if (isDuplicate) throw new APIError({ status: 409, message: "A fee template with this name and academic year already exists" });
        }

        await prisma.$transaction(async (tx) => {
            const { components, installments, ...templateFields } = payload;

            const templateData = Object.fromEntries(
                Object.entries(templateFields).filter(([, v]) => v !== undefined)
            ) as Prisma.Fee_TemplateUpdateInput;

            const updated = await tx.fee_Template.update({ where: { id: isTemplateExists.id }, data: templateData });

            if (components) {
                await tx.fee_Component.updateMany({
                    where: { template_id: id, is_deleted: false },
                    data: { is_deleted: true, deleted_at: new Date() },
                });
                await tx.fee_Component.createMany({
                    data: components.map(c => ({
                        template_id: id,
                        name: c.name,
                        amount: c.amount,
                    })),
                });
            }

            if (installments) {
                await tx.fee_Installment.updateMany({
                    where: { template_id: id, is_deleted: false },
                    data: { is_deleted: true, deleted_at: new Date() },
                });
                await tx.fee_Installment.createMany({
                    data: installments.map(i => ({
                        template_id: id,
                        label: i.label,
                        due_date: i.due_date,
                    })),
                });
            }

            await createLog({
                entity_id: isTemplateExists.id,
                entity_type: ENTITY_TYPE.FEE_TEMPLATE,
                action_type: ACTION_TYPE.UPDATE,
                school_id: isTemplateExists.school_id,
                user_id: user.id,
                before_data: isTemplateExists,
                after_data: updated,
            }, tx);
        });

        sendResponse(res, { statusCode: 200, message: "Fee template updated successfully" });
    } catch (error) {
        next(error);
    }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = idParamSchema.parse(req.params);
        const user = (req as AuthenticatedRequest).user;

        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const isTemplateExists = await prisma.fee_Template.findFirst({
            where: { id, school_id: user.schoolId, is_deleted: false },
        });
        if (!isTemplateExists) throw new APIError({ status: 404, message: "Fee template not found" });

        await prisma.$transaction(async (tx) => {
            await tx.fee_Template.update({
                where: { id: isTemplateExists.id },
                data: { is_deleted: true, deleted_at: new Date() },
            });

            await createLog({
                entity_id: isTemplateExists.id,
                entity_type: ENTITY_TYPE.FEE_TEMPLATE,
                action_type: ACTION_TYPE.DELETE,
                school_id: isTemplateExists.school_id,
                user_id: user.id,
                before_data: isTemplateExists,
            }, tx);
        });

        sendResponse(res, { statusCode: 200, message: "Fee template deleted successfully" });
    } catch (error) {
        next(error);
    }
};
