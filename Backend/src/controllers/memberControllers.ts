import type { NextFunction, Request, Response } from "express";
import { ENTITY_TYPE, type Prisma } from "@prisma/client";
import prisma from "../utils/prisma.js";
import APIError from "../utils/APIError.js";
import { sendResponse } from "../utils/sendResponse.js";
import { paginate } from "../utils/paginate.js";
import { ACTION_TYPE, createLog } from "../utils/logs.js";
import { resolvePermissions } from "../permissions/engine.js";
import type { CreateMemberInput, ListMembersQuery, SetOwnerInput, UpdateMemberInput } from "../validators/memberValidators.js";

// Every route here runs ownSchoolOrPlatformAdmin() first, so :id is a school the caller may act on.

const memberSelect = {
    id: true,
    user_id: true,
    school_id: true,
    is_owner: true,
    is_active: true,
    created_at: true,
    user: { select: { id: true, first_name: true, last_name: true, email: true, country_code: true, mobile_number: true } },
    roles: {
        where: { role: { is_deleted: false } },
        select: { role: { select: { id: true, name: true, is_system: true } } },
        orderBy: { role_id: 'asc' },
    },
} satisfies Prisma.User_School_MembershipSelect;

/** Roles a school can use: the system roles and its own custom roles. */
const assignableRoles = (schoolId: number): Prisma.App_RoleWhereInput => ({
    is_deleted: false,
    OR: [{ school_id: null, is_system: true }, { school_id: schoolId }],
});

/** Locks the school so membership and owner changes in it run one at a time. */
async function lockSchool(tx: Prisma.TransactionClient, schoolId: number) {
    const rows = await tx.$queryRaw<{ id: number }[]>`
        SELECT id FROM \`School\` WHERE id = ${schoolId} AND is_deleted = false FOR UPDATE`;
    if (rows.length === 0) throw new APIError({ status: 404, message: "School not found" });
}

/** Finds a registered user and locks the row, so the account cannot be deleted while it is being added. */
async function lockUserByMobile(tx: Prisma.TransactionClient, countryCode: string, mobileNumber: string) {
    const [user] = await tx.$queryRaw<{ id: number }[]>`
        SELECT id FROM \`User\`
        WHERE country_code = ${countryCode} AND mobile_number = ${mobileNumber} AND is_deleted = false
        FOR UPDATE`;
    if (!user) {
        throw new APIError({ status: 404, message: "No registered user has this mobile number. Ask them to register first." });
    }
    return user;
}

/**
 * Stops privilege escalation: apart from the owner and platform admins, nobody can hand out,
 * or manage a member who holds, a permission they do not have themselves.
 */
async function assertCanManageRoles(actorId: number, schoolId: number, roles: { permissions: Prisma.JsonValue }[]) {
    const actor = await resolvePermissions(actorId, schoolId);
    if (actor?.isPlatformAdmin || actor?.isOwner) return;

    const held = new Set(actor?.permissions);
    if (roles.some(role => (role.permissions as string[]).some(permission => !held.has(permission)))) {
        throw new APIError({ status: 403, message: "You cannot manage a role with more access than your own" });
    }
}

async function findAssignableRoles(tx: Prisma.TransactionClient, schoolId: number, roleIds: number[]) {
    const roles = await tx.app_Role.findMany({
        where: { ...assignableRoles(schoolId), id: { in: roleIds } },
        select: { id: true, permissions: true },
    });
    if (roles.length !== roleIds.length) throw new APIError({ status: 404, message: "Role not found" });
    return roles;
}

export const list = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { search, is_owner, is_active } = req.query as unknown as ListMembersQuery;
        const contains = { contains: search };

        const result = await paginate('user_School_Membership', req.query as Record<string, unknown>, {
            where: {
                school_id: Number(req.params.id),
                ...(is_owner !== undefined && { is_owner }),
                ...(is_active !== undefined && { is_active }),
                user: {
                    is_deleted: false,
                    ...(search && {
                        OR: [{ first_name: contains }, { last_name: contains }, { email: contains }, { mobile_number: { contains: search } }],
                    }),
                },
            },
            select: memberSelect,
        });

        sendResponse(res, { data: result });
    } catch (error) {
        next(error);
    }
};

export const listRoles = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const roles = await prisma.app_Role.findMany({
            where: assignableRoles(Number(req.params.id)),
            select: { id: true, name: true, is_system: true },
            orderBy: { id: 'asc' },
        });
        sendResponse(res, { data: roles });
    } catch (error) {
        next(error);
    }
};

export const create = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const schoolId = Number(req.params.id);
        const actorId = req.user!.id;
        const { country_code, mobile_number, role_ids }: CreateMemberInput = req.body;

        const member = await prisma.$transaction(async (tx) => {
            await lockSchool(tx, schoolId);
            await assertCanManageRoles(actorId, schoolId, await findAssignableRoles(tx, schoolId, role_ids));

            const user = await lockUserByMobile(tx, country_code, mobile_number);
            const existing = await tx.user_School_Membership.findUnique({
                where: { user_id_school_id: { user_id: user.id, school_id: schoolId } },
                select: { is_active: true },
            });
            if (existing) {
                throw new APIError({
                    status: 409,
                    message: existing.is_active ? "This user is already a member" : "This user is a deactivated member. Reactivate them instead.",
                });
            }

            const created = await tx.user_School_Membership.create({
                data: {
                    user_id: user.id,
                    school_id: schoolId,
                    roles: { create: role_ids.map(role_id => ({ role_id })) },
                },
                select: memberSelect,
            });

            await createLog({
                user_id: actorId,
                school_id: schoolId,
                action_type: ACTION_TYPE.CREATE,
                entity_type: ENTITY_TYPE.MEMBERSHIP,
                entity_id: created.id,
                after_data: created,
            }, tx);

            return created;
        });

        sendResponse(res, { statusCode: 201, message: "Member added successfully", data: member });
    } catch (error) {
        next(error);
    }
};

export const update = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const schoolId = Number(req.params.id);
        const memberId = Number(req.params.memberId);
        const actorId = req.user!.id;
        const { role_ids, is_active }: UpdateMemberInput = req.body;

        const member = await prisma.$transaction(async (tx) => {
            await lockSchool(tx, schoolId);

            const existing = await tx.user_School_Membership.findFirst({
                where: { id: memberId, school_id: schoolId, user: { is_deleted: false } },
                select: memberSelect,
            });
            if (!existing) throw new APIError({ status: 404, message: "Member not found" });

            if (existing.user_id === actorId) {
                throw new APIError({ status: 409, message: "You cannot change your own membership" });
            }
            // Role changes would have no effect while the owner bypasses permission checks
            if (existing.is_owner) {
                throw new APIError({ status: 409, message: "The school owner cannot be changed. Transfer ownership first." });
            }

            const currentRoleIds = existing.roles.map(r => r.role.id);
            const affected = await findAssignableRoles(tx, schoolId, [...new Set([...currentRoleIds, ...(role_ids ?? [])])]);
            await assertCanManageRoles(actorId, schoolId, affected);

            const updated = await tx.user_School_Membership.update({
                where: { id: memberId },
                data: {
                    ...(is_active !== undefined && { is_active }),
                    ...(role_ids && {
                        roles: {
                            deleteMany: { role_id: { notIn: role_ids } },
                            createMany: { data: role_ids.map(role_id => ({ role_id })), skipDuplicates: true },
                        },
                    }),
                },
                select: memberSelect,
            });

            await createLog({
                user_id: actorId,
                school_id: schoolId,
                action_type: ACTION_TYPE.UPDATE,
                entity_type: ENTITY_TYPE.MEMBERSHIP,
                entity_id: memberId,
                before_data: existing,
                after_data: updated,
            }, tx);

            return updated;
        });

        sendResponse(res, { message: "Member updated successfully", data: member });
    } catch (error) {
        next(error);
    }
};

/** Assigns the first owner, or transfers ownership. The previous owner stays a member with any roles they hold. */
export const setOwner = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const schoolId = Number(req.params.id);
        const actorId = req.user!.id;
        const { country_code, mobile_number }: SetOwnerInput = req.body;

        const owner = await prisma.$transaction(async (tx) => {
            await lockSchool(tx, schoolId);

            const previous = await tx.user_School_Membership.findFirst({
                where: { school_id: schoolId, is_owner: true },
                select: memberSelect,
            });
            // The permission check ran before the lock, so a transfer may have finished in between
            if (req.user!.role !== 'SUPERADMIN' && previous?.user_id !== actorId) {
                throw new APIError({ status: 403, message: "Only the current owner can transfer ownership" });
            }

            const user = await lockUserByMobile(tx, country_code, mobile_number);
            if (previous?.user_id === user.id) {
                throw new APIError({ status: 409, message: "This user is already the school owner" });
            }

            if (previous) {
                await tx.user_School_Membership.update({ where: { id: previous.id }, data: { is_owner: false, owner_school_id: null } });
            }
            const updated = await tx.user_School_Membership.upsert({
                where: { user_id_school_id: { user_id: user.id, school_id: schoolId } },
                create: { user_id: user.id, school_id: schoolId, is_owner: true, owner_school_id: schoolId },
                update: { is_owner: true, owner_school_id: schoolId, is_active: true },
                select: memberSelect,
            });

            await createLog({
                user_id: actorId,
                school_id: schoolId,
                action_type: ACTION_TYPE.UPDATE,
                entity_type: ENTITY_TYPE.MEMBERSHIP,
                entity_id: updated.id,
                ...(previous && { before_data: { owner: previous } }),
                after_data: { owner: updated },
            }, tx);

            return updated;
        });

        sendResponse(res, { message: "School owner updated successfully", data: owner });
    } catch (error) {
        next(error);
    }
};
