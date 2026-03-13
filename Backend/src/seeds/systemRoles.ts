import prisma from "../utils/prisma.js";
import { PERMISSIONS } from "../permissions/registry.js";

/**
 * System role definitions.
 *
 * These roles are seeded once and marked is_system = true.
 * They cannot be deleted or renamed by schools.
 * Schools CAN extend them by adding permissions through custom role overlays.
 *
 * school_id = null means system-wide (not owned by any school).
 */
const SYSTEM_ROLES = [
    {
        name: 'SCHOOL_ADMIN',
        permissions: [
            // Full school-level access
            PERMISSIONS.STUDENT_CREATE, PERMISSIONS.STUDENT_READ, PERMISSIONS.STUDENT_UPDATE, PERMISSIONS.STUDENT_DELETE, PERMISSIONS.STUDENT_LIST,
            PERMISSIONS.TEACHER_CREATE, PERMISSIONS.TEACHER_READ, PERMISSIONS.TEACHER_UPDATE, PERMISSIONS.TEACHER_DELETE, PERMISSIONS.TEACHER_LIST,
            PERMISSIONS.CLASSROOM_CREATE, PERMISSIONS.CLASSROOM_READ, PERMISSIONS.CLASSROOM_UPDATE, PERMISSIONS.CLASSROOM_DELETE, PERMISSIONS.CLASSROOM_LIST,
            PERMISSIONS.BUS_CREATE, PERMISSIONS.BUS_READ, PERMISSIONS.BUS_UPDATE, PERMISSIONS.BUS_DELETE, PERMISSIONS.BUS_LIST,
            PERMISSIONS.BUS_STAFF_CREATE, PERMISSIONS.BUS_STAFF_READ, PERMISSIONS.BUS_STAFF_UPDATE, PERMISSIONS.BUS_STAFF_DELETE, PERMISSIONS.BUS_STAFF_LIST,
            PERMISSIONS.ROUTE_CREATE, PERMISSIONS.ROUTE_READ, PERMISSIONS.ROUTE_UPDATE, PERMISSIONS.ROUTE_DELETE, PERMISSIONS.ROUTE_LIST,
            PERMISSIONS.PARENT_CREATE, PERMISSIONS.PARENT_READ, PERMISSIONS.PARENT_UPDATE, PERMISSIONS.PARENT_LIST,
            PERMISSIONS.SUBJECT_CREATE, PERMISSIONS.SUBJECT_READ, PERMISSIONS.SUBJECT_UPDATE, PERMISSIONS.SUBJECT_DELETE, PERMISSIONS.SUBJECT_LIST,
            PERMISSIONS.NOTICE_CREATE, PERMISSIONS.NOTICE_READ, PERMISSIONS.NOTICE_UPDATE, PERMISSIONS.NOTICE_DELETE, PERMISSIONS.NOTICE_LIST,
            PERMISSIONS.SCHOOL_READ, PERMISSIONS.SCHOOL_UPDATE,
            // New Modules added below
            PERMISSIONS.ATTENDANCE_CREATE, PERMISSIONS.ATTENDANCE_READ, PERMISSIONS.ATTENDANCE_UPDATE, PERMISSIONS.ATTENDANCE_LIST,
            PERMISSIONS.BUS_ATTENDANCE_CREATE, PERMISSIONS.BUS_ATTENDANCE_READ, PERMISSIONS.BUS_ATTENDANCE_LIST,
            PERMISSIONS.EXAM_CREATE, PERMISSIONS.EXAM_READ, PERMISSIONS.EXAM_UPDATE, PERMISSIONS.EXAM_DELETE, PERMISSIONS.EXAM_LIST,
            PERMISSIONS.MARKS_CREATE, PERMISSIONS.MARKS_READ, PERMISSIONS.MARKS_UPDATE, PERMISSIONS.MARKS_DELETE, PERMISSIONS.MARKS_LIST,
            PERMISSIONS.LECTURE_CREATE, PERMISSIONS.LECTURE_READ, PERMISSIONS.LECTURE_UPDATE, PERMISSIONS.LECTURE_DELETE, PERMISSIONS.LECTURE_LIST,
            // Fee management
            PERMISSIONS.FEE_TEMPLATE_CREATE, PERMISSIONS.FEE_TEMPLATE_READ, PERMISSIONS.FEE_TEMPLATE_UPDATE, PERMISSIONS.FEE_TEMPLATE_DELETE, PERMISSIONS.FEE_TEMPLATE_LIST,
            PERMISSIONS.FEE_ASSIGNMENT_CREATE, PERMISSIONS.FEE_ASSIGNMENT_READ, PERMISSIONS.FEE_ASSIGNMENT_LIST, PERMISSIONS.FEE_ASSIGNMENT_DELETE,
            PERMISSIONS.FEE_PAYMENT_CREATE, PERMISSIONS.FEE_PAYMENT_READ, PERMISSIONS.FEE_PAYMENT_UPDATE, PERMISSIONS.FEE_PAYMENT_DELETE, PERMISSIONS.FEE_PAYMENT_LIST,
            PERMISSIONS.FEE_REPORT_READ,
            // Event calendar
            PERMISSIONS.EVENT_CREATE, PERMISSIONS.EVENT_READ, PERMISSIONS.EVENT_UPDATE, PERMISSIONS.EVENT_DELETE, PERMISSIONS.EVENT_LIST,
            // Promotions
            PERMISSIONS.PROMOTION_CREATE, PERMISSIONS.PROMOTION_READ,
        ],
    },
    {
        name: 'TEACHER',
        permissions: [
            PERMISSIONS.STUDENT_READ, PERMISSIONS.STUDENT_LIST,
            PERMISSIONS.CLASSROOM_READ, PERMISSIONS.CLASSROOM_LIST,
            PERMISSIONS.SUBJECT_READ, PERMISSIONS.SUBJECT_LIST,
            PERMISSIONS.NOTICE_READ, PERMISSIONS.NOTICE_LIST,
            PERMISSIONS.TEACHER_READ,
            PERMISSIONS.SCHOOL_READ,
            PERMISSIONS.ATTENDANCE_CREATE, PERMISSIONS.ATTENDANCE_READ, PERMISSIONS.ATTENDANCE_UPDATE, PERMISSIONS.ATTENDANCE_LIST,
            PERMISSIONS.EXAM_READ, PERMISSIONS.EXAM_LIST,
            PERMISSIONS.MARKS_CREATE, PERMISSIONS.MARKS_READ, PERMISSIONS.MARKS_UPDATE, PERMISSIONS.MARKS_LIST,
            PERMISSIONS.LECTURE_READ, PERMISSIONS.LECTURE_LIST,
            // Event calendar (own class only — enforced in controller)
            PERMISSIONS.EVENT_CREATE, PERMISSIONS.EVENT_READ, PERMISSIONS.EVENT_UPDATE, PERMISSIONS.EVENT_DELETE, PERMISSIONS.EVENT_LIST,
        ],
    },
    {
        name: 'BUS_INCHARGE',
        permissions: [
            PERMISSIONS.BUS_READ, PERMISSIONS.BUS_LIST, PERMISSIONS.BUS_UPDATE,
            PERMISSIONS.BUS_STAFF_READ, PERMISSIONS.BUS_STAFF_LIST,
            PERMISSIONS.ROUTE_READ, PERMISSIONS.ROUTE_LIST,
            PERMISSIONS.STUDENT_READ, PERMISSIONS.STUDENT_LIST,
            PERMISSIONS.SCHOOL_READ,
            PERMISSIONS.BUS_ATTENDANCE_CREATE, PERMISSIONS.BUS_ATTENDANCE_READ, PERMISSIONS.BUS_ATTENDANCE_LIST,
            // Event calendar (read-only)
            PERMISSIONS.EVENT_READ, PERMISSIONS.EVENT_LIST,
        ],
    },
    {
        name: 'PARENT',
        permissions: [
            PERMISSIONS.STUDENT_READ,
            PERMISSIONS.NOTICE_READ, PERMISSIONS.NOTICE_LIST,
            PERMISSIONS.SCHOOL_READ,
            PERMISSIONS.ATTENDANCE_READ,
            PERMISSIONS.BUS_ATTENDANCE_READ,
            PERMISSIONS.MARKS_READ,
            // Fee reports (own child only — enforced in controller)
            PERMISSIONS.FEE_REPORT_READ,
            // Event calendar (filtered by audience — enforced in controller)
            PERMISSIONS.EVENT_READ, PERMISSIONS.EVENT_LIST,
        ],
    },
] as const;

/**
 * Seeds system roles into the database.
 * Idempotent — safe to run multiple times.
 * Uses upsert to avoid duplicates and update permissions if they change.
 */
export async function seedSystemRoles(): Promise<void> {
    console.log('Seeding system roles...');

    for (const roleDef of SYSTEM_ROLES) {
        const existing = await prisma.app_Role.findFirst({
            where: { name: roleDef.name, school_id: null, is_system: true },
        });

        if (existing) {
            await prisma.app_Role.update({
                where: { id: existing.id },
                data: {
                    permissions: [...roleDef.permissions],
                    is_deleted: false,
                },
            });
        } else {
            await prisma.app_Role.create({
                data: {
                    name: roleDef.name,
                    school_id: null,
                    permissions: [...roleDef.permissions],
                    is_system: true,
                },
            });
        }
        console.log(`  ✓ ${roleDef.name}`);
    }

    console.log('System roles seeded successfully.');
}

/** Export role names for reference */
export const SYSTEM_ROLE_NAMES = SYSTEM_ROLES.map(r => r.name);
