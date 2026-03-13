import type { NextFunction, Request, Response } from "express";
import { idParamSchema } from "../validators/commonValidators.js";
import prisma from "../utils/prisma.js";
import APIError from "../utils/APIError.js";
import { sendResponse } from "../utils/sendResponse.js";
import { createSchema, updateSchema, listSchema } from "../validators/eventValidators.js";
import { ACTION_TYPE, createLog } from "../utils/logs.js";
import { ENTITY_TYPE, Prisma } from "@prisma/client";
import { paginate } from "../utils/paginate.js";

interface AuthenticatedRequest extends Request {
    user?: { id: number; role: string; schoolId?: number };
}

const CLASS_SPECIFIC_AUDIENCES = ['SPECIFIC_CLASS', 'SPECIFIC_SECTION'];

/**
 * Enforces teacher ABAC:
 * - Teachers can only create/edit events with class-specific audiences
 * - Teachers can only target classrooms they are assigned to (as class teacher or via lectures)
 * - Non-teacher non-owner users (e.g., SCHOOL_ADMIN) have no restrictions beyond RBAC
 */
async function enforceTeacherAbac(
    userId: number,
    schoolId: number,
    isOwner: boolean,
    audience: string,
    classroomId: number | undefined | null,
): Promise<void> {
    if (isOwner) return;

    const teacherProfile = await prisma.teacher.findFirst({
        where: { user_id: userId, school_id: schoolId, is_deleted: false },
    });

    if (!teacherProfile) return; // Not a teacher — admin-level user, no further restriction

    // Teachers must only create class-specific events
    if (!CLASS_SPECIFIC_AUDIENCES.includes(audience)) {
        throw new APIError({ status: 403, message: "Teachers can only create class-specific events" });
    }

    // Verify the teacher is assigned to the target classroom
    if (classroomId) {
        const isAssigned = await prisma.classroom.findFirst({
            where: {
                id: classroomId,
                school_id: schoolId,
                is_deleted: false,
                OR: [
                    { class_teacher_id: teacherProfile.id },
                    { lectures: { some: { teacher_id: teacherProfile.id, is_deleted: false } } },
                ],
            },
        });
        if (!isAssigned) {
            throw new APIError({ status: 403, message: "You can only create events for your assigned classes" });
        }
    }
}

export const show = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = idParamSchema.parse(req.params);
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const event = await prisma.school_Event.findFirst({
            where: { id, school_id: user.schoolId, is_deleted: false },
            include: {
                classroom: { select: { id: true, name: true, section: true } },
                creator: { select: { id: true, first_name: true, last_name: true } },
            },
        });

        if (!event) throw new APIError({ status: 404, message: "Event not found" });

        sendResponse(res, { statusCode: 200, data: event });
    } catch (error) {
        next(error);
    }
};

export const list = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const { from_date, to_date, audience, classroom_id } = listSchema.parse(req.query);

        const _whereCondition: Prisma.School_EventWhereInput = {
            school_id: user.schoolId,
            is_deleted: false,
        };

        if (from_date || to_date) {
            _whereCondition.event_date = {};
            if (from_date) _whereCondition.event_date.gte = from_date;
            if (to_date) _whereCondition.event_date.lte = to_date;
        }

        if (audience) _whereCondition.audience = audience;
        if (classroom_id) _whereCondition.classroom_id = classroom_id;

        const result = await paginate('school_Event', req.query as Record<string, unknown>, {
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

        // Validate classroom belongs to this school if provided
        if (payload.classroom_id) {
            const classroom = await prisma.classroom.findFirst({
                where: { id: payload.classroom_id, school_id: user.schoolId, is_deleted: false },
            });
            if (!classroom) throw new APIError({ status: 404, message: "Classroom not found" });
        }

        // Determine ownership for ABAC
        const membership = await prisma.user_School_Membership.findFirst({
            where: { user_id: user.id, school_id: user.schoolId, is_active: true },
        });
        const isOwner = membership?.is_owner ?? false;

        await enforceTeacherAbac(user.id, user.schoolId, isOwner, payload.audience, payload.classroom_id);

        const event = await prisma.$transaction(async (tx) => {
            const created = await tx.school_Event.create({
                data: {
                    school_id: user.schoolId!,
                    title: payload.title,
                    description: payload.description ?? null,
                    event_date: payload.event_date,
                    start_time: payload.start_time ?? null,
                    end_time: payload.end_time ?? null,
                    is_all_day: payload.is_all_day,
                    audience: payload.audience,
                    classroom_id: payload.classroom_id ?? null,
                    created_by: user.id,
                },
            });

            await createLog({
                entity_id: created.id,
                entity_type: ENTITY_TYPE.EVENT,
                action_type: ACTION_TYPE.CREATE,
                school_id: user.schoolId!,
                user_id: user.id,
                after_data: created,
            }, tx);

            return created;
        });

        sendResponse(res, { statusCode: 201, message: "Event created successfully", data: event });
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

        const existingEvent = await prisma.school_Event.findFirst({
            where: { id, school_id: user.schoolId, is_deleted: false },
        });
        if (!existingEvent) throw new APIError({ status: 404, message: "Event not found" });

        // Validate classroom belongs to this school if provided
        const targetClassroomId = payload.classroom_id !== undefined ? payload.classroom_id : existingEvent.classroom_id;
        if (payload.classroom_id) {
            const classroom = await prisma.classroom.findFirst({
                where: { id: payload.classroom_id, school_id: user.schoolId, is_deleted: false },
            });
            if (!classroom) throw new APIError({ status: 404, message: "Classroom not found" });
        }

        // Determine ownership for ABAC
        const membership = await prisma.user_School_Membership.findFirst({
            where: { user_id: user.id, school_id: user.schoolId, is_active: true },
        });
        const isOwner = membership?.is_owner ?? false;

        // Resolve effective audience and classroom_id after potential update
        const effectiveAudience = payload.audience ?? existingEvent.audience;
        const effectiveClassroomId = targetClassroomId;

        await enforceTeacherAbac(user.id, user.schoolId, isOwner, effectiveAudience, effectiveClassroomId);

        await prisma.$transaction(async (tx) => {
            const updateData = Object.fromEntries(
                Object.entries(payload).filter(([, v]) => v !== undefined)
            ) as Prisma.School_EventUpdateInput;

            const updated = await tx.school_Event.update({
                where: { id: existingEvent.id },
                data: updateData,
            });

            await createLog({
                entity_id: existingEvent.id,
                entity_type: ENTITY_TYPE.EVENT,
                action_type: ACTION_TYPE.UPDATE,
                school_id: existingEvent.school_id,
                user_id: user.id,
                before_data: existingEvent,
                after_data: updated,
            }, tx);
        });

        sendResponse(res, { statusCode: 200, message: "Event updated successfully" });
    } catch (error) {
        next(error);
    }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = idParamSchema.parse(req.params);
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const existingEvent = await prisma.school_Event.findFirst({
            where: { id, school_id: user.schoolId, is_deleted: false },
        });
        if (!existingEvent) throw new APIError({ status: 404, message: "Event not found" });

        // Determine ownership for ABAC
        const membership = await prisma.user_School_Membership.findFirst({
            where: { user_id: user.id, school_id: user.schoolId, is_active: true },
        });
        const isOwner = membership?.is_owner ?? false;

        // Teachers can only delete events for their assigned classrooms
        await enforceTeacherAbac(
            user.id,
            user.schoolId,
            isOwner,
            existingEvent.audience,
            existingEvent.classroom_id,
        );

        await prisma.$transaction(async (tx) => {
            await tx.school_Event.update({
                where: { id: existingEvent.id },
                data: { is_deleted: true, deleted_at: new Date() },
            });

            await createLog({
                entity_id: existingEvent.id,
                entity_type: ENTITY_TYPE.EVENT,
                action_type: ACTION_TYPE.DELETE,
                school_id: existingEvent.school_id,
                user_id: user.id,
                before_data: existingEvent,
            }, tx);
        });

        sendResponse(res, { statusCode: 200, message: "Event deleted successfully" });
    } catch (error) {
        next(error);
    }
};
