import type { NextFunction, Request, Response } from "express";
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

            if (!user.schoolId) {
                throw new APIError({ status: 400, message: "School context is required" });
            }

            const result = await evaluatePermission({
                userId: user.id,
                schoolId: user.schoolId,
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
