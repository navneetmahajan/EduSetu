import type { NextFunction, Request, Response } from "express";
import { idParamSchema } from "../validators/commonValidators.js";
import prisma from "../utils/prisma.js";
import APIError from "../utils/APIError.js";
import { sendResponse } from "../utils/sendResponse.js";
import { createSchema, updateSchema, listSchema } from "../validators/noticeBoardValidators.js";
import { ACTION_TYPE, createLog } from "../utils/logs.js";
import { ENTITY_TYPE, NOTICE_AUDIENCE, Prisma, ROLE } from "@prisma/client";

interface AuthenticatedRequest extends Request {
    user?: { id: number; role: string; schoolId?: number };
}

/**
 * Returns the set of notice audiences visible to a given role.
 * ADMIN sees all. Other roles see EVERYONE + their role-specific audience.
 */
function getAllowedAudiences(role: string): NOTICE_AUDIENCE[] {
    switch (role) {
        case ROLE.SUPERADMIN:
        case ROLE.ADMIN:
            return Object.values(NOTICE_AUDIENCE);
        default:
            return [NOTICE_AUDIENCE.EVERYONE];
    }
}

export const show = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = idParamSchema.parse(req.params);
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const allowedAudiences = getAllowedAudiences(user.role);

        const notice = await prisma.notice_Board.findFirst({
            where: { id, school_id: user.schoolId, is_deleted: false, audience: { in: allowedAudiences } },
            include: { creator: { select: { id: true, first_name: true, last_name: true } } }
        });

        if (!notice) throw new APIError({ status: 404, message: "Notice not found" });

        sendResponse(res, { statusCode: 200, data: notice });
    } catch (error) {
        next(error);
    }
};

export const list = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const { audience } = listSchema.parse(req.query);
        const allowedAudiences = getAllowedAudiences(user.role);

        const _whereCondition: Prisma.Notice_BoardWhereInput = {
            school_id: user.schoolId,
            is_deleted: false,
            audience: { in: audience ? (allowedAudiences.includes(audience) ? [audience] : []) : allowedAudiences }
        };

        const notices = await prisma.notice_Board.findMany({
            where: _whereCondition,
            orderBy: { created_at: "desc" },
            include: { creator: { select: { first_name: true, last_name: true } } }
        });

        sendResponse(res, { statusCode: 200, data: notices });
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

        const notice = await prisma.$transaction(async (tx) => {
            const created = await tx.notice_Board.create({
                data: {
                    school_id: isSchoolExists.id,
                    title: payload.title,
                    message: payload.message,
                    audience: payload.audience,
                    created_by: user.id,
                }
            });

            await createLog({
                entity_id: created.id,
                entity_type: ENTITY_TYPE.NOTICE,
                action_type: ACTION_TYPE.CREATE,
                school_id: isSchoolExists.id,
                user_id: user.id,
                after_data: created,
            }, tx);

            return created;
        });

        sendResponse(res, { statusCode: 201, message: "Notice created successfully", data: notice });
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

        const isNoticeExists = await prisma.notice_Board.findFirst({ where: { id, school_id: user.schoolId, is_deleted: false } });
        if (!isNoticeExists) throw new APIError({ status: 404, message: "Notice not found" });

        const noticeData = Object.fromEntries(
            Object.entries(payload).filter(([, v]) => v !== undefined)
        ) as Prisma.Notice_BoardUpdateInput;

        await prisma.$transaction(async (tx) => {
            const updated = await tx.notice_Board.update({ where: { id: isNoticeExists.id }, data: noticeData });

            await createLog({
                entity_id: isNoticeExists.id,
                entity_type: ENTITY_TYPE.NOTICE,
                action_type: ACTION_TYPE.UPDATE,
                school_id: isNoticeExists.school_id,
                user_id: user.id,
                before_data: isNoticeExists,
                after_data: updated,
            }, tx);
        });

        sendResponse(res, { statusCode: 200, message: "Notice updated successfully" });
    } catch (error) {
        next(error);
    }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = idParamSchema.parse(req.params);
        const user = (req as AuthenticatedRequest).user;

        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const isNoticeExists = await prisma.notice_Board.findFirst({ where: { id, school_id: user.schoolId, is_deleted: false } });
        if (!isNoticeExists) throw new APIError({ status: 404, message: "Notice not found" });

        await prisma.$transaction(async (tx) => {
            await tx.notice_Board.update({ where: { id: isNoticeExists.id }, data: { is_deleted: true, deleted_at: new Date() } });

            await createLog({
                entity_id: isNoticeExists.id,
                entity_type: ENTITY_TYPE.NOTICE,
                action_type: ACTION_TYPE.DELETE,
                school_id: isNoticeExists.school_id,
                user_id: user.id,
                before_data: isNoticeExists,
            }, tx);
        });

        sendResponse(res, { statusCode: 200, message: "Notice deleted successfully" });
    } catch (error) {
        next(error);
    }
};
