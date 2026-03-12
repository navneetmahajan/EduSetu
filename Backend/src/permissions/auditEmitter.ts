import type { EvaluationContext, EvaluationResult } from "./engine.js";
import prisma from "../utils/prisma.js";

/**
 * Authorization Audit Emitter
 *
 * Persists every permission evaluation decision to the Auth_Audit_Log table
 * for compliance, debugging, and security monitoring.
 *
 * What gets logged:
 *   - Every DENY decision (always — security-critical)
 *   - ALLOW decisions for write operations (create/update/delete)
 *   - Read/list successes are skipped (noise reduction)
 *
 * Rate limiting:
 *   - If a user triggers >50 DENY events per permission within 60s,
 *     further DB writes are suppressed (stdout warning only).
 *   - Prevents audit table flooding from brute-force or misconfigured clients.
 */

/** Permission actions that are considered write operations */
const WRITE_ACTIONS = ['create', 'update', 'delete'];

function isWritePermission(permission: string): boolean {
    const action = permission.split(':')[1] ?? '';
    return WRITE_ACTIONS.includes(action);
}

// ── Rate Limiting ──────────────────────────────────────────────

const RATE_LIMIT_MAX = 50;
const RATE_LIMIT_WINDOW_MS = 60_000;

interface RateBucket {
    count: number;
    resetAt: number;
}

const denyCounters = new Map<string, RateBucket>();

function isRateLimited(userId: number, permission: string): boolean {
    const key = `${userId}:${permission}`;
    const now = Date.now();
    const bucket = denyCounters.get(key);

    if (!bucket || now >= bucket.resetAt) {
        denyCounters.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
        return false;
    }

    bucket.count++;
    return bucket.count > RATE_LIMIT_MAX;
}

// ── Extended Context (IP + User-Agent) ─────────────────────────

export interface AuditContext {
    ip?: string | undefined;
    userAgent?: string | undefined;
}

/**
 * Emits an audit event for a permission evaluation result.
 * Writes to Auth_Audit_Log (fire-and-forget) + stdout in dev.
 */
export function emitAuditEvent(
    ctx: EvaluationContext,
    result: EvaluationResult,
    extra?: AuditContext,
): void {
    const decision = result.allowed ? 'ALLOW' : 'DENY';

    // Skip logging successful read/list operations to reduce noise
    if (result.allowed && !isWritePermission(ctx.permission)) {
        return;
    }

    // Rate limit DENY floods
    if (!result.allowed && isRateLimited(ctx.userId, ctx.permission)) {
        if (process.env.NODE_ENV !== 'production') {
            console.warn(`[audit-rate-limit] Suppressed DENY flood: user=${ctx.userId} perm=${ctx.permission}`);
        }
        return;
    }

    // Persist to database (fire-and-forget — never block auth pipeline)
    prisma.auth_Audit_Log.create({
        data: {
            user_id: ctx.userId,
            school_id: ctx.schoolId,
            permission: ctx.permission,
            decision,
            reason: result.reason,
            detail: result.detail ?? null,
            ip_address: extra?.ip ?? null,
            user_agent: extra?.userAgent ?? null,
        },
    }).catch((err: unknown) => {
        console.error('[audit-emitter] Failed to persist audit log:', err);
    });

    // Stdout in dev for quick debugging
    if (process.env.NODE_ENV !== 'production') {
        console.log(JSON.stringify({
            timestamp: new Date().toISOString(),
            type: 'auth_decision',
            userId: ctx.userId,
            schoolId: ctx.schoolId,
            permission: ctx.permission,
            decision,
            reason: result.reason,
            ...(result.detail && { detail: result.detail }),
        }));
    }
}

/**
 * Logs a failed authentication attempt (JWT verification failure).
 * Called from authMiddleware when token is invalid/expired.
 */
export function emitFailedAuthEvent(reason: string, extra?: AuditContext): void {
    prisma.auth_Audit_Log.create({
        data: {
            user_id: 0,
            school_id: 0,
            permission: 'auth:verify',
            decision: 'DENY',
            reason,
            ip_address: extra?.ip ?? null,
            user_agent: extra?.userAgent ?? null,
        },
    }).catch((err: unknown) => {
        console.error('[audit-emitter] Failed to persist auth failure log:', err);
    });

    if (process.env.NODE_ENV !== 'production') {
        console.log(JSON.stringify({
            timestamp: new Date().toISOString(),
            type: 'auth_failure',
            reason,
            ip: extra?.ip,
        }));
    }
}
