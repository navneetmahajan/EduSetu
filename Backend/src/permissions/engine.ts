import prisma from "../utils/prisma.js";
import { ROLE } from "@prisma/client";
import type { Permission } from "./registry.js";
import { checkSubscriptionGate } from "../policies/subscriptionPolicy.js";
import { checkDepartmentScope } from "../policies/departmentPolicy.js";
import { emitAuditEvent, type AuditContext } from "./auditEmitter.js";

export interface EvaluationContext {
    userId: number;
    schoolId: number;
    permission: Permission;
    audit?: AuditContext;
}

export type DenialReason =
    | 'platform_admin'
    | 'school_owner'
    | 'permission_granted'
    | 'permission_denied'
    | 'no_membership'
    | 'inactive_membership'
    | 'subscription_blocked'
    | 'department_blocked';

export interface EvaluationResult {
    allowed: boolean;
    reason: DenialReason;
    resolvedPermissions?: string[] | undefined;
    detail?: string | undefined;
}

/**
 * Permission Evaluation Engine — the ONLY place in the codebase that makes access decisions.
 *
 * Pipeline:
 *   1. Platform Admin check → allow all
 *   2. School Owner bypass → allow all within their school
 *   3. Role resolution from UserSchoolMembership
 *   4. Permission aggregation (union across all roles)
 *   5. ABAC: Subscription gate
 *   6. ABAC: Department scope (stub — pass-through)
 *   7. Allow/Deny based on resolved permission set
 */
export async function evaluatePermission(ctx: EvaluationContext): Promise<EvaluationResult> {
    const emit = (result: EvaluationResult) => {
        emitAuditEvent(ctx, result, ctx.audit);
        return result;
    };

    // Stage 1: Platform Admin bypass
    const user = await prisma.user.findUnique({
        where: { id: ctx.userId, is_deleted: false },
        select: { id: true, role: true }
    });

    if (!user) {
        return emit({ allowed: false, reason: 'permission_denied' });
    }

    if (user.role === ROLE.SUPERADMIN) {
        return emit({ allowed: true, reason: 'platform_admin' });
    }

    // Stage 2: School Owner bypass
    const membership = await prisma.user_School_Membership.findUnique({
        where: { user_id_school_id: { user_id: ctx.userId, school_id: ctx.schoolId } },
        include: {
            school: { select: { subscription_plan: true } },
            roles: {
                include: {
                    role: { select: { permissions: true, is_deleted: true } }
                }
            }
        }
    });

    if (!membership) {
        return emit({ allowed: false, reason: 'no_membership' });
    }

    if (!membership.is_active) {
        return emit({ allowed: false, reason: 'inactive_membership' });
    }

    if (membership.is_owner) {
        return emit({ allowed: true, reason: 'school_owner' });
    }

    // Stage 3 + 4: Role resolution + Permission aggregation (union)
    const resolvedPermissions = new Set<string>();

    for (const userRole of membership.roles) {
        if (userRole.role.is_deleted) continue;
        for (const perm of userRole.role.permissions as string[]) {
            resolvedPermissions.add(perm);
        }
    }

    const permissionSet = Array.from(resolvedPermissions);

    // Stage 5: ABAC — Subscription gate
    const subscriptionResult = checkSubscriptionGate(ctx.permission, membership.school.subscription_plan);
    if (!subscriptionResult.allowed) {
        return emit({
            allowed: false,
            reason: 'subscription_blocked',
            resolvedPermissions: permissionSet,
            detail: `Requires ${subscriptionResult.requiredTier} plan (current: ${subscriptionResult.currentTier})`,
        });
    }

    // Stage 6: ABAC — Department scope (stub — pass-through until activated)
    const departmentResult = checkDepartmentScope(ctx);
    if (!departmentResult.allowed) {
        return emit({
            allowed: false,
            reason: 'department_blocked',
            resolvedPermissions: permissionSet,
            detail: departmentResult.detail,
        });
    }

    // Stage 7: Final check
    if (resolvedPermissions.has(ctx.permission)) {
        return emit({ allowed: true, reason: 'permission_granted', resolvedPermissions: permissionSet });
    }

    return emit({ allowed: false, reason: 'permission_denied', resolvedPermissions: permissionSet });
}

/**
 * Resolves the full set of permissions for a user in a school context.
 * Used by the frontend to determine UI visibility.
 */
export async function resolvePermissions(userId: number, schoolId: number): Promise<{
    permissions: string[];
    isOwner: boolean;
    isPlatformAdmin: boolean;
} | null> {
    const user = await prisma.user.findUnique({
        where: { id: userId, is_deleted: false },
        select: { role: true }
    });

    if (!user) return null;

    const isPlatformAdmin = user.role === ROLE.SUPERADMIN;

    const membership = await prisma.user_School_Membership.findUnique({
        where: { user_id_school_id: { user_id: userId, school_id: schoolId } },
        include: {
            roles: {
                include: {
                    role: { select: { permissions: true, is_deleted: true } }
                }
            }
        }
    });

    if (!membership?.is_active && !isPlatformAdmin) return null;

    const isOwner = membership?.is_owner ?? false;

    const resolvedPermissions = new Set<string>();
    if (membership) {
        for (const userRole of membership.roles) {
            if (userRole.role.is_deleted) continue;
            for (const perm of userRole.role.permissions as string[]) {
                resolvedPermissions.add(perm);
            }
        }
    }

    return {
        permissions: Array.from(resolvedPermissions),
        isOwner,
        isPlatformAdmin,
    };
}
