import type { NextFunction, Request, Response } from "express";
import { idParamSchema } from "../validators/commonValidators.js";
import prisma from "../utils/prisma.js";
import APIError from "../utils/APIError.js";
import { sendResponse } from "../utils/sendResponse.js";
import { createSchema, bulkCreateSchema, listSchema } from "../validators/feeAssignmentValidators.js";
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

        const assignment = await prisma.student_Fee_Assignment.findFirst({
            where: { id, school_id: user.schoolId, is_deleted: false },
            include: {
                template: {
                    include: {
                        components: { where: { is_deleted: false } },
                        installments: { where: { is_deleted: false }, orderBy: { due_date: 'asc' } },
                    },
                },
                payments: { where: { is_deleted: false } },
                student: { select: { id: true, first_name: true, last_name: true, admission_number: true } },
            },
        });

        if (!assignment) throw new APIError({ status: 404, message: "Fee assignment not found" });

        sendResponse(res, { statusCode: 200, data: assignment });
    } catch (error) {
        next(error);
    }
};

export const list = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const { student_id, template_id, classroom_id } = listSchema.parse(req.query);

        const _whereCondition: Prisma.Student_Fee_AssignmentWhereInput = { school_id: user.schoolId, is_deleted: false };
        if (student_id) _whereCondition.student_id = student_id;
        if (template_id) _whereCondition.template_id = template_id;
        if (classroom_id) _whereCondition.student = { classroom_id: classroom_id };

        const result = await paginate('student_Fee_Assignment', req.query as Record<string, unknown>, {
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

        const isTemplateExists = await prisma.fee_Template.findFirst({
            where: { id: payload.template_id, school_id: user.schoolId, is_deleted: false },
        });
        if (!isTemplateExists) throw new APIError({ status: 404, message: "Fee template not found" });

        const isStudentExists = await prisma.student.findFirst({
            where: { id: payload.student_id, school_id: user.schoolId, is_deleted: false },
        });
        if (!isStudentExists) throw new APIError({ status: 404, message: "Student not found" });

        const isDuplicate = await prisma.student_Fee_Assignment.findFirst({
            where: { student_id: payload.student_id, template_id: payload.template_id, is_deleted: false },
        });
        if (isDuplicate) throw new APIError({ status: 409, message: "Fee template is already assigned to this student" });

        const assignment = await prisma.$transaction(async (tx) => {
            const created = await tx.student_Fee_Assignment.create({
                data: {
                    student_id: payload.student_id,
                    template_id: payload.template_id,
                    school_id: user.schoolId!,
                },
            });

            await createLog({
                entity_id: created.id,
                entity_type: ENTITY_TYPE.FEE_ASSIGNMENT,
                action_type: ACTION_TYPE.CREATE,
                school_id: user.schoolId!,
                user_id: user.id,
                after_data: created,
            }, tx);

            return created;
        });

        sendResponse(res, { statusCode: 201, message: "Fee assignment created successfully", data: assignment });
    } catch (error) {
        next(error);
    }
};

export const bulkCreate = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const payload = bulkCreateSchema.parse(req.body);
        const user = (req as AuthenticatedRequest).user;

        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const isTemplateExists = await prisma.fee_Template.findFirst({
            where: { id: payload.template_id, school_id: user.schoolId, is_deleted: false },
        });
        if (!isTemplateExists) throw new APIError({ status: 404, message: "Fee template not found" });

        const validStudents = await prisma.student.findMany({
            where: { id: { in: payload.student_ids }, school_id: user.schoolId, is_deleted: false },
            select: { id: true },
        });
        if (validStudents.length !== payload.student_ids.length) {
            throw new APIError({ status: 404, message: "One or more students not found in this school" });
        }

        const result = await prisma.$transaction(async (tx) => {
            const created = await tx.student_Fee_Assignment.createMany({
                data: payload.student_ids.map(student_id => ({
                    student_id,
                    template_id: payload.template_id,
                    school_id: user.schoolId!,
                })),
                skipDuplicates: true,
            });

            await createLog({
                entity_id: payload.template_id,
                entity_type: ENTITY_TYPE.FEE_ASSIGNMENT,
                action_type: ACTION_TYPE.CREATE,
                school_id: user.schoolId!,
                user_id: user.id,
                after_data: { template_id: payload.template_id, student_ids: payload.student_ids, count: created.count },
            }, tx);

            return created;
        });

        sendResponse(res, { statusCode: 201, message: `Fee template assigned to ${result.count} student(s)`, data: { count: result.count } });
    } catch (error) {
        next(error);
    }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = idParamSchema.parse(req.params);
        const user = (req as AuthenticatedRequest).user;

        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const isAssignmentExists = await prisma.student_Fee_Assignment.findFirst({
            where: { id, school_id: user.schoolId, is_deleted: false },
        });
        if (!isAssignmentExists) throw new APIError({ status: 404, message: "Fee assignment not found" });

        const paymentCount = await prisma.fee_Payment.count({
            where: { assignment_id: id, is_deleted: false },
        });
        if (paymentCount > 0) {
            throw new APIError({ status: 409, message: "Cannot remove assignment with existing payments" });
        }

        await prisma.$transaction(async (tx) => {
            await tx.student_Fee_Assignment.update({
                where: { id: isAssignmentExists.id },
                data: { is_deleted: true, deleted_at: new Date() },
            });

            await createLog({
                entity_id: isAssignmentExists.id,
                entity_type: ENTITY_TYPE.FEE_ASSIGNMENT,
                action_type: ACTION_TYPE.DELETE,
                school_id: isAssignmentExists.school_id,
                user_id: user.id,
                before_data: isAssignmentExists,
            }, tx);
        });

        sendResponse(res, { statusCode: 200, message: "Fee assignment removed successfully" });
    } catch (error) {
        next(error);
    }
};
