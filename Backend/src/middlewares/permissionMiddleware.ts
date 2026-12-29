import type { NextFunction, Request, Response } from "express";
import { ROLE } from "@prisma/client";
import { evaluatePermission } from "../permissions/engine.js";
import type { Permission } from "../permissions/registry.js";
import APIError from "../utils/APIError.js";

/**
 * Permission middleware factory.
 *
 * Usage in routes:
 *   router.post('/', isAuth(), requirePermission('student:create'), create);
 *
 * Must be placed AFTER isAuth() — it depends on req.user being populated.
 * Calls the permission evaluation engine. Returns 404 for cross-tenant denial
 * (per security rule: prefer 404 over 403 for tenant isolation).
 */
export const requirePermission = (permission: Permission) =>
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const user = req.user;

            if (!user?.id) {
                throw new APIError({ status: 401, message: "Authentication required" });
            }

            // Platform admins have no school of their own; the engine allows them before any school lookup
            if (!user.schoolId && user.role !== ROLE.SUPERADMIN) {
                throw new APIError({ status: 400, message: "School context is required" });
            }

            const result = await evaluatePermission({
                userId: user.id,
                schoolId: user.schoolId ?? 0,
                permission,
                audit: {
                    ip: req.ip,
                    userAgent: req.headers['user-agent'],
                },
            });

            if (!result.allowed) {
                // Per security rules: prefer 404 over 403 for cross-tenant access
                if (result.reason === 'no_membership') {
                    throw new APIError({ status: 404, message: "Resource not found" });
                }
                throw new APIError({ status: 403, message: "You do not have permission to perform this action" });
            }

            next();
        } catch (error) {
            next(error);
        }
    };

/**
 * Platform-only middleware. Allows only platform admins (SUPERADMIN).
 * Does NOT require schoolId — platform operations are school-independent.
 *
 * Usage: router.post('/', isAuth(), platformOnly(), create);
 */
export const platformOnly = () =>
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const user = req.user;

            if (!user?.id) {
                throw new APIError({ status: 401, message: "Authentication required" });
            }

            const result = await evaluatePermission({
                userId: user.id,
                schoolId: 0, // Platform-level — no school context
                permission: '' as Permission, // Not checked for platform admin
                audit: {
                    ip: req.ip,
                    userAgent: req.headers['user-agent'],
                },
            });

            if (result.reason !== 'platform_admin') {
                throw new APIError({ status: 403, message: "Platform admin access required" });
            }

            next();
        } catch (error) {
            next(error);
        }
    };

/** Allows a user to act on their own record, or a platform admin on any. Expects an :id param. */
export const selfOrPlatformAdmin = () =>
    (req: Request, res: Response, next: NextFunction) => {
        if (req.user?.role === ROLE.SUPERADMIN || req.user?.id === Number(req.params.id)) return next();
        next(new APIError({ status: 404, message: "User not found" }));
    };

/** Limits school users to their own school, before any permission check. Expects the school in an :id param. */
export const ownSchoolOrPlatformAdmin = () =>
    (req: Request, res: Response, next: NextFunction) => {
        if (req.user?.role === ROLE.SUPERADMIN || req.user?.schoolId === Number(req.params.id)) return next();
        next(new APIError({ status: 404, message: "School not found" }));
    };
