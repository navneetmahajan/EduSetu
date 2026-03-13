import type { NextFunction, Request, Response } from "express";
import { idParamSchema } from "../validators/commonValidators.js";
import prisma from "../utils/prisma.js";
import APIError from "../utils/APIError.js";
import { sendResponse } from "../utils/sendResponse.js";
import { createSchema, updateSchema, listSchema } from "../validators/feePaymentValidators.js";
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

        const payment = await prisma.fee_Payment.findFirst({
            where: { id, school_id: user.schoolId, is_deleted: false },
            include: {
                assignment: {
                    include: {
                        student: { select: { id: true, first_name: true, last_name: true, admission_number: true } },
                    },
                },
                installment: { select: { id: true, label: true, due_date: true } },
            },
        });

        if (!payment) throw new APIError({ status: 404, message: "Fee payment not found" });

        sendResponse(res, { statusCode: 200, data: payment });
    } catch (error) {
        next(error);
    }
};

export const list = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const { student_id, assignment_id, installment_id, from_date, to_date } = listSchema.parse(req.query);

        const _whereCondition: Prisma.Fee_PaymentWhereInput = { school_id: user.schoolId, is_deleted: false };

        if (assignment_id) _whereCondition.assignment_id = assignment_id;
        if (installment_id) _whereCondition.installment_id = installment_id;
        if (student_id) _whereCondition.assignment = { student_id };

        if (from_date || to_date) {
            _whereCondition.payment_date = {};
            if (from_date) _whereCondition.payment_date.gte = from_date;
            if (to_date) _whereCondition.payment_date.lte = to_date;
        }

        const result = await paginate('fee_Payment', req.query as Record<string, unknown>, {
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

        // 1. Validate assignment belongs to this school
        const assignment = await prisma.student_Fee_Assignment.findFirst({
            where: { id: payload.assignment_id, school_id: user.schoolId, is_deleted: false },
        });
        if (!assignment) throw new APIError({ status: 404, message: "Fee assignment not found" });

        // 2. Validate installment exists and belongs to SAME template as assignment
        const installment = await prisma.fee_Installment.findFirst({
            where: { id: payload.installment_id, template_id: assignment.template_id, is_deleted: false },
        });
        if (!installment) throw new APIError({ status: 404, message: "Installment not found for this fee template" });

        // 3. Create payment with school_id from JWT
        const payment = await prisma.$transaction(async (tx) => {
            const created = await tx.fee_Payment.create({
                data: {
                    school_id: user.schoolId!,
                    assignment_id: assignment.id,
                    installment_id: installment.id,
                    amount_paid: payload.amount_paid,
                    payment_date: payload.payment_date,
                    payment_mode: payload.payment_mode,
                    receipt_number: payload.receipt_number ?? null,
                    remarks: payload.remarks ?? null,
                    recorded_by: user.id,
                },
            });

            await createLog({
                entity_id: created.id,
                entity_type: ENTITY_TYPE.FEE_PAYMENT,
                action_type: ACTION_TYPE.CREATE,
                school_id: user.schoolId!,
                user_id: user.id,
                after_data: created,
            }, tx);

            return created;
        });

        sendResponse(res, { statusCode: 201, message: "Payment recorded successfully", data: payment });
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

        const isPaymentExists = await prisma.fee_Payment.findFirst({
            where: { id, school_id: user.schoolId, is_deleted: false },
        });
        if (!isPaymentExists) throw new APIError({ status: 404, message: "Fee payment not found" });

        await prisma.$transaction(async (tx) => {
            const updateData = Object.fromEntries(
                Object.entries(payload).filter(([, v]) => v !== undefined)
            ) as Prisma.Fee_PaymentUpdateInput;

            const updated = await tx.fee_Payment.update({
                where: { id: isPaymentExists.id },
                data: updateData,
            });

            await createLog({
                entity_id: isPaymentExists.id,
                entity_type: ENTITY_TYPE.FEE_PAYMENT,
                action_type: ACTION_TYPE.UPDATE,
                school_id: isPaymentExists.school_id,
                user_id: user.id,
                before_data: isPaymentExists,
                after_data: updated,
            }, tx);
        });

        sendResponse(res, { statusCode: 200, message: "Fee payment updated successfully" });
    } catch (error) {
        next(error);
    }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = idParamSchema.parse(req.params);
        const user = (req as AuthenticatedRequest).user;

        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const isPaymentExists = await prisma.fee_Payment.findFirst({
            where: { id, school_id: user.schoolId, is_deleted: false },
        });
        if (!isPaymentExists) throw new APIError({ status: 404, message: "Fee payment not found" });

        await prisma.$transaction(async (tx) => {
            await tx.fee_Payment.update({
                where: { id: isPaymentExists.id },
                data: { is_deleted: true, deleted_at: new Date() },
            });

            await createLog({
                entity_id: isPaymentExists.id,
                entity_type: ENTITY_TYPE.FEE_PAYMENT,
                action_type: ACTION_TYPE.DELETE,
                school_id: isPaymentExists.school_id,
                user_id: user.id,
                before_data: isPaymentExists,
            }, tx);
        });

        sendResponse(res, { statusCode: 200, message: "Fee payment deleted successfully" });
    } catch (error) {
        next(error);
    }
};
