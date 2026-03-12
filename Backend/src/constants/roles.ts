import { ROLE } from '@prisma/client';

/**
 * Canonical role constants — single source of truth.
 *
 * All route guards and authorization checks MUST import from here.
 * Never use raw strings or import ROLE directly from @prisma/client in routes.
 *
 * Current Prisma enum values:
 *   SUPERADMIN → Platform-level admin (manages all schools)
 *   ADMIN      → School-level admin (manages one school)
 *   USER       → Base authenticated user (no school-specific role yet)
 *
 * These aliases exist so a future enum rename (e.g. SUPERADMIN → PLATFORM_ADMIN)
 * only requires changing this file + a migration, not every route file.
 */

export const PLATFORM_ADMIN = ROLE.SUPERADMIN;
export const SCHOOL_ADMIN = ROLE.ADMIN;
export const BASE_USER = ROLE.USER;

export { ROLE };
