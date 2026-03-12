/**
 * Permission Registry — Single source of truth for all atomic permissions.
 *
 * Format: "module:action"
 * No other file defines permissions. All access decisions reference these keys.
 *
 * To add a new permission:
 *   1. Add the key here
 *   2. Assign it to the relevant system roles in seeds/systemRoles.ts
 *   3. Use requirePermission('module:action') in the route file
 */

export const PERMISSIONS = {
    // School management (platform-level)
    SCHOOL_CREATE: 'school:create',
    SCHOOL_READ: 'school:read',
    SCHOOL_UPDATE: 'school:update',
    SCHOOL_DELETE: 'school:delete',
    SCHOOL_LIST: 'school:list',

    // User management (platform-level)
    USER_LIST: 'user:list',
    USER_READ: 'user:read',
    USER_UPDATE: 'user:update',
    USER_DELETE: 'user:delete',

    // Student management
    STUDENT_CREATE: 'student:create',
    STUDENT_READ: 'student:read',
    STUDENT_UPDATE: 'student:update',
    STUDENT_DELETE: 'student:delete',
    STUDENT_LIST: 'student:list',

    // Teacher management
    TEACHER_CREATE: 'teacher:create',
    TEACHER_READ: 'teacher:read',
    TEACHER_UPDATE: 'teacher:update',
    TEACHER_DELETE: 'teacher:delete',
    TEACHER_LIST: 'teacher:list',

    // Classroom management
    CLASSROOM_CREATE: 'classroom:create',
    CLASSROOM_READ: 'classroom:read',
    CLASSROOM_UPDATE: 'classroom:update',
    CLASSROOM_DELETE: 'classroom:delete',
    CLASSROOM_LIST: 'classroom:list',

    // Bus management
    BUS_CREATE: 'bus:create',
    BUS_READ: 'bus:read',
    BUS_UPDATE: 'bus:update',
    BUS_DELETE: 'bus:delete',
    BUS_LIST: 'bus:list',

    // Bus staff management
    BUS_STAFF_CREATE: 'bus_staff:create',
    BUS_STAFF_READ: 'bus_staff:read',
    BUS_STAFF_UPDATE: 'bus_staff:update',
    BUS_STAFF_DELETE: 'bus_staff:delete',
    BUS_STAFF_LIST: 'bus_staff:list',

    // Route management
    ROUTE_CREATE: 'route:create',
    ROUTE_READ: 'route:read',
    ROUTE_UPDATE: 'route:update',
    ROUTE_DELETE: 'route:delete',
    ROUTE_LIST: 'route:list',

    // Parent management
    PARENT_CREATE: 'parent:create',
    PARENT_READ: 'parent:read',
    PARENT_UPDATE: 'parent:update',
    PARENT_LIST: 'parent:list',

    // Subject management
    SUBJECT_CREATE: 'subject:create',
    SUBJECT_READ: 'subject:read',
    SUBJECT_UPDATE: 'subject:update',
    SUBJECT_DELETE: 'subject:delete',
    SUBJECT_LIST: 'subject:list',

    // Subject catalog (platform-level)
    SUBJECT_CATALOG_CREATE: 'subject_catalog:create',
    SUBJECT_CATALOG_READ: 'subject_catalog:read',
    SUBJECT_CATALOG_UPDATE: 'subject_catalog:update',
    SUBJECT_CATALOG_DELETE: 'subject_catalog:delete',
    SUBJECT_CATALOG_LIST: 'subject_catalog:list',

    // Notice board
    NOTICE_CREATE: 'notice:create',
    NOTICE_READ: 'notice:read',
    NOTICE_UPDATE: 'notice:update',
    NOTICE_DELETE: 'notice:delete',
    NOTICE_LIST: 'notice:list',

    // Attendance management
    ATTENDANCE_CREATE: 'attendance:create',
    ATTENDANCE_READ: 'attendance:read',
    ATTENDANCE_UPDATE: 'attendance:update',
    ATTENDANCE_LIST: 'attendance:list',

    // Bus attendance
    BUS_ATTENDANCE_CREATE: 'bus_attendance:create',
    BUS_ATTENDANCE_READ: 'bus_attendance:read',
    BUS_ATTENDANCE_LIST: 'bus_attendance:list',

    // Exam management
    EXAM_CREATE: 'exam:create',
    EXAM_READ: 'exam:read',
    EXAM_UPDATE: 'exam:update',
    EXAM_DELETE: 'exam:delete',
    EXAM_LIST: 'exam:list',

    // Marks management
    MARKS_CREATE: 'marks:create',
    MARKS_READ: 'marks:read',
    MARKS_UPDATE: 'marks:update',
    MARKS_DELETE: 'marks:delete',
    MARKS_LIST: 'marks:list',

    // Lecture/Timetable management
    LECTURE_CREATE: 'lecture:create',
    LECTURE_READ: 'lecture:read',
    LECTURE_UPDATE: 'lecture:update',
    LECTURE_DELETE: 'lecture:delete',
    LECTURE_LIST: 'lecture:list',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

/** All valid permission keys as a flat array */
export const ALL_PERMISSIONS: Permission[] = Object.values(PERMISSIONS);
