import type { NextFunction, Request, Response } from "express";
import { ENTITY_TYPE, Prisma, type DAY_OF_WEEK } from "@prisma/client";
import prisma from "../utils/prisma.js";
import APIError from "../utils/APIError.js";
import { sendResponse } from "../utils/sendResponse.js";
import { paginate } from "../utils/paginate.js";
import { ACTION_TYPE, createLog } from "../utils/logs.js";
import type { CreateTimetableInput, ScheduleInput, UpdatePeriodsInput, UpdateTimetableInput } from "../validators/timetableValidators.js";

const timetableInclude = {
    periods: { orderBy: { period_number: 'asc' } },
    creator: { select: { first_name: true, last_name: true } },
} satisfies Prisma.TimetableInclude;

const entryInclude = {
    classroom: { select: { id: true, name: true, section: true } },
    teacher: { select: { id: true, first_name: true, last_name: true } },
    subject: { select: { id: true, subject_catalog: { select: { name: true, code: true } } } },
    period: true,
} satisfies Prisma.Timetable_EntryInclude;

function getActor(req: Request) {
    if (!req.user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });
    return { userId: req.user.id, schoolId: req.user.schoolId };
}

async function findTimetable(client: Prisma.TransactionClient, id: number, schoolId: number) {
    const timetable = await client.timetable.findFirst({
        where: { id, school_id: schoolId, is_deleted: false },
        include: timetableInclude,
    });
    if (!timetable) throw new APIError({ status: 404, message: "Timetable not found" });
    return { ...timetable, working_days: timetable.working_days as DAY_OF_WEEK[] }; // stored as JSON
}

/** Runs a change and its audit log in one transaction, holding a lock on the timetable. */
async function changeTimetable<T extends object>(
    req: Request,
    actionType: ACTION_TYPE,
    change: (tx: Prisma.TransactionClient, timetable: Awaited<ReturnType<typeof findTimetable>>) => Promise<T>,
): Promise<T> {
    const { userId, schoolId } = getActor(req);
    const id = Number(req.params.id);

    return prisma.$transaction(async (tx) => {
        // Serializes concurrent edits, so checks made in `change` stay true until commit
        await tx.$queryRaw`SELECT id FROM \`Timetable\` WHERE id = ${id} AND school_id = ${schoolId} FOR UPDATE`;
        const existing = await findTimetable(tx, id, schoolId);
        const result = await change(tx, existing);

        await createLog({
            user_id: userId,
            school_id: schoolId,
            action_type: actionType,
            entity_type: ENTITY_TYPE.TIMETABLE,
            entity_id: id,
            before_data: existing,
            after_data: result,
        }, tx);

        return result;
    });
}

export const list = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { schoolId } = getActor(req);
        const { academic_year, is_active } = req.query as { academic_year?: string; is_active?: unknown };

        const result = await paginate('timetable', req.query as Record<string, unknown>, {
            where: {
                school_id: schoolId,
                is_deleted: false,
                ...(academic_year && { academic_year }),
                ...(is_active !== undefined && { is_active }),
            },
            include: timetableInclude,
        });

        sendResponse(res, { data: result });
    } catch (error) {
        next(error);
    }
};

export const show = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { schoolId } = getActor(req);
        sendResponse(res, { data: await findTimetable(prisma, Number(req.params.id), schoolId) });
    } catch (error) {
        next(error);
    }
};

export const create = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { userId, schoolId } = getActor(req);
        const payload: CreateTimetableInput = req.body;

        const timetable = await prisma.$transaction(async (tx) => {
            const created = await tx.timetable.create({
                data: {
                    school_id: schoolId,
                    created_by: userId,
                    name: payload.name,
                    academic_year: payload.academic_year,
                    working_days: payload.working_days,
                    periods: { create: payload.periods.map(p => ({ ...p, label: p.label || null })) },
                },
                include: timetableInclude,
            });

            await createLog({
                user_id: userId,
                school_id: schoolId,
                action_type: ACTION_TYPE.CREATE,
                entity_type: ENTITY_TYPE.TIMETABLE,
                entity_id: created.id,
                after_data: created,
            }, tx);

            return created;
        });

        sendResponse(res, { statusCode: 201, message: "Timetable created successfully", data: timetable });
    } catch (error) {
        next(error);
    }
};

export const update = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { name, academic_year, working_days }: UpdateTimetableInput = req.body;

        const updated = await changeTimetable(req, ACTION_TYPE.UPDATE, async (tx, existing) => {
            if (academic_year && academic_year !== existing.academic_year && existing.is_active) {
                throw new APIError({ status: 409, message: "Cannot change the academic year of an active timetable" });
            }
            if (working_days) {
                const orphaned = await tx.timetable_Entry.count({
                    where: { timetable_id: existing.id, day_of_week: { notIn: working_days } },
                });
                if (orphaned > 0) {
                    throw new APIError({ status: 409, message: "Cannot remove a working day that still has scheduled classes" });
                }
            }

            return tx.timetable.update({
                where: { id: existing.id },
                data: {
                    ...(name !== undefined && { name }),
                    ...(academic_year !== undefined && { academic_year }),
                    ...(working_days !== undefined && { working_days }),
                },
                include: timetableInclude,
            });
        });

        sendResponse(res, { message: "Timetable updated successfully", data: updated });
    } catch (error) {
        next(error);
    }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
    try {
        await changeTimetable(req, ACTION_TYPE.DELETE, (tx, existing) => tx.timetable.update({
            where: { id: existing.id },
            data: { is_deleted: true, is_active: false, deleted_at: new Date() },
        }));

        sendResponse(res, { message: "Timetable deleted successfully" });
    } catch (error) {
        next(error);
    }
};

/** Makes this the school's only active timetable for its academic year. */
export const activate = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { schoolId } = getActor(req);
        // Lock the school first so two activations cannot both win
        const activated = await prisma.$transaction(async (tx) => {
            await tx.$queryRaw`SELECT id FROM \`School\` WHERE id = ${schoolId} FOR UPDATE`;
            const existing = await findTimetable(tx, Number(req.params.id), schoolId);

            await tx.timetable.updateMany({
                where: { school_id: schoolId, academic_year: existing.academic_year, is_active: true, id: { not: existing.id } },
                data: { is_active: false },
            });
            const result = await tx.timetable.update({
                where: { id: existing.id },
                data: { is_active: true },
                include: timetableInclude,
            });

            await createLog({
                user_id: req.user!.id,
                school_id: schoolId,
                action_type: ACTION_TYPE.UPDATE,
                entity_type: ENTITY_TYPE.TIMETABLE,
                entity_id: existing.id,
                before_data: existing,
                after_data: result,
            }, tx);

            return result;
        });

        sendResponse(res, { message: "Timetable activated successfully", data: activated });
    } catch (error) {
        next(error);
    }
};

/** Replaces the period list. Periods are matched by number, so existing schedule entries are kept. */
export const updatePeriods = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { periods }: UpdatePeriodsInput = req.body;

        const updated = await changeTimetable(req, ACTION_TYPE.UPDATE, async (tx, existing) => {
            const teachingNumbers = periods.filter(p => !p.is_break).map(p => p.period_number);
            const orphaned = await tx.timetable_Entry.count({
                where: { timetable_id: existing.id, period: { period_number: { notIn: teachingNumbers } } },
            });
            if (orphaned > 0) {
                throw new APIError({ status: 409, message: "Cannot remove a period, or make it a break, while it has scheduled classes" });
            }

            await tx.timetable_Period.deleteMany({
                where: { timetable_id: existing.id, period_number: { notIn: periods.map(p => p.period_number) } },
            });

            // At most 20 periods (enforced by the validator)
            return tx.timetable.update({
                where: { id: existing.id },
                data: {
                    periods: {
                        upsert: periods.map(({ period_number, label, ...times }) => {
                            const fields = { ...times, label: label || null };
                            return {
                                where: { timetable_id_period_number: { timetable_id: existing.id, period_number } },
                                update: fields,
                                create: { period_number, ...fields },
                            };
                        }),
                    },
                },
                include: timetableInclude,
            });
        });

        sendResponse(res, { message: "Periods updated successfully", data: updated });
    } catch (error) {
        next(error);
    }
};

/** Replaces one classroom's whole weekly schedule. */
export const setClassroomSchedule = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { schoolId } = getActor(req);
        const { classroom_id, entries }: ScheduleInput = req.body;

        const { entries: saved } = await changeTimetable(req, ACTION_TYPE.UPDATE, async (tx, timetable) => {
            const teacherIds = [...new Set(entries.map(e => e.teacher_id))];
            const subjectIds = [...new Set(entries.map(e => e.subject_id))];

            const classroom = await tx.classroom.findFirst({
                where: { id: classroom_id, school_id: schoolId, is_deleted: false }, select: { id: true },
            });
            if (!classroom) throw new APIError({ status: 404, message: "Classroom not found in this school" });

            const teacherCount = await tx.teacher.count({ where: { id: { in: teacherIds }, school_id: schoolId, is_deleted: false } });
            if (teacherCount !== teacherIds.length) throw new APIError({ status: 404, message: "Teacher not found in this school" });

            const subjectCount = await tx.subject.count({ where: { id: { in: subjectIds }, class_id: classroom_id, is_deleted: false } });
            if (subjectCount !== subjectIds.length) throw new APIError({ status: 404, message: "Subject not found in this classroom" });

            const periodByNumber = new Map(timetable.periods.map(p => [p.period_number, p]));
            const rows = entries.map(({ period_number, day_of_week, teacher_id, subject_id }) => {
                const period = periodByNumber.get(period_number);
                if (!period || period.is_break) {
                    throw new APIError({ status: 400, message: `Period ${period_number} is not a class period in this timetable` });
                }
                if (!timetable.working_days.includes(day_of_week)) {
                    throw new APIError({ status: 400, message: `${day_of_week} is not a working day in this timetable` });
                }
                return { timetable_id: timetable.id, classroom_id, period_id: period.id, day_of_week, teacher_id, subject_id };
            });

            // One query for every other class these teachers take, compared in memory
            const slot = (e: { teacher_id: number; day_of_week: DAY_OF_WEEK; period_id: number }) => `${e.teacher_id}:${e.day_of_week}:${e.period_id}`;
            const wanted = new Set(rows.map(slot));
            const others = await tx.timetable_Entry.findMany({
                where: { timetable_id: timetable.id, teacher_id: { in: teacherIds }, classroom_id: { not: classroom_id } },
                include: entryInclude,
            });
            const clash = others.find(e => wanted.has(slot(e)));
            if (clash) {
                throw new APIError({
                    status: 409,
                    message: `${clash.teacher.first_name} ${clash.teacher.last_name} already teaches ${clash.classroom.name} ${clash.classroom.section} on ${clash.day_of_week}, period ${clash.period.period_number}`,
                });
            }

            await tx.timetable_Entry.deleteMany({ where: { timetable_id: timetable.id, classroom_id } });
            await tx.timetable_Entry.createMany({ data: rows });

            return {
                classroom_id,
                entries: await tx.timetable_Entry.findMany({ where: { timetable_id: timetable.id, classroom_id }, include: entryInclude }),
            };
        });

        sendResponse(res, { message: "Schedule saved successfully", data: saved });
    } catch (error) {
        next(error);
    }
};

/** Day-by-day grid for one classroom or one teacher. */
export const view = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { schoolId } = getActor(req);
        const { classroom_id, teacher_id, day_of_week } = req.query as unknown as { classroom_id?: number; teacher_id?: number; day_of_week?: DAY_OF_WEEK };

        const { periods, id, name, academic_year, working_days, is_active } = await findTimetable(prisma, Number(req.params.id), schoolId);
        const entries = await prisma.timetable_Entry.findMany({
            where: {
                timetable_id: id,
                ...(classroom_id && { classroom_id }),
                ...(teacher_id && { teacher_id }),
                ...(day_of_week && { day_of_week }),
            },
            include: entryInclude,
        });

        const entryBySlot = new Map(entries.map(e => [`${e.day_of_week}:${e.period_id}`, e]));
        const days = day_of_week ? working_days.filter(d => d === day_of_week) : working_days;
        const grid = Object.fromEntries(days.map(day => [day, periods.map(p => {
            const entry = entryBySlot.get(`${day}:${p.id}`);
            return {
                period_number: p.period_number,
                start_time: p.start_time,
                end_time: p.end_time,
                is_break: p.is_break,
                label: p.label,
                entry: entry ? { id: entry.id, classroom: entry.classroom, teacher: entry.teacher, subject: entry.subject } : null,
            };
        })]));

        sendResponse(res, { data: { timetable: { id, name, academic_year, working_days, is_active }, grid } });
    } catch (error) {
        next(error);
    }
};
