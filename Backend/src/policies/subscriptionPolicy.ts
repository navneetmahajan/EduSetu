import { SUBSCRIPTION_PLAN } from "@prisma/client";
import { PERMISSIONS, type Permission } from "../permissions/registry.js";

/**
 * Subscription Gating Policy — ABAC Check A
 *
 * Maps modules to the minimum subscription tier required.
 * Permissions not listed here are available on ALL tiers (including FREE_TRIAL).
 *
 * Tier hierarchy: FREE_TRIAL < PRO
 *
 * To gate a new module:
 *   1. Add its permission keys to the appropriate tier set below
 *   2. No engine changes needed — the gate reads from this map
 */

/** Permissions that require PRO tier */
const PRO_ONLY_PERMISSIONS: Set<string> = new Set([
    // Bus & transport module — PRO only
    PERMISSIONS.BUS_CREATE,
    PERMISSIONS.BUS_UPDATE,
    PERMISSIONS.BUS_DELETE,
    PERMISSIONS.BUS_STAFF_CREATE,
    PERMISSIONS.BUS_STAFF_UPDATE,
    PERMISSIONS.BUS_STAFF_DELETE,
    PERMISSIONS.ROUTE_CREATE,
    PERMISSIONS.ROUTE_UPDATE,
    PERMISSIONS.ROUTE_DELETE,
]);

/**
 * Tier hierarchy for comparison.
 * Higher number = higher tier.
 */
const TIER_RANK: Record<SUBSCRIPTION_PLAN, number> = {
    [SUBSCRIPTION_PLAN.FREE_TRIAL]: 0,
    [SUBSCRIPTION_PLAN.PRO]: 1,
};

export interface SubscriptionCheckResult {
    allowed: boolean;
    requiredTier?: SUBSCRIPTION_PLAN | undefined;
    currentTier: SUBSCRIPTION_PLAN;
}

/**
 * Checks if a school's subscription tier allows the given permission.
 *
 * Returns allowed=true if:
 *   - The permission is not gated (available on all tiers)
 *   - The school's tier meets or exceeds the required tier
 */
export function checkSubscriptionGate(
    permission: Permission,
    schoolTier: SUBSCRIPTION_PLAN
): SubscriptionCheckResult {
    // Read-only access is never gated — all tiers can read
    if (permission.endsWith(':read') || permission.endsWith(':list')) {
        return { allowed: true, currentTier: schoolTier };
    }

    if (PRO_ONLY_PERMISSIONS.has(permission)) {
        const allowed = TIER_RANK[schoolTier] >= TIER_RANK[SUBSCRIPTION_PLAN.PRO];
        return {
            allowed,
            requiredTier: allowed ? undefined : SUBSCRIPTION_PLAN.PRO,
            currentTier: schoolTier,
        };
    }

    // Permission not gated — allow on all tiers
    return { allowed: true, currentTier: schoolTier };
}
