import type { NextFunction, Request, Response } from "express";
import prisma from "../utils/prisma.js";
import APIError from "../utils/APIError.js";
import { sendResponse } from "../utils/sendResponse.js";
import { studentParamSchema, classroomParamSchema } from "../validators/feeReportValidators.js";

interface AuthenticatedRequest extends Request {
    user?: { id: number; role: string; schoolId?: number };
}

/**
 * GET /fee-report/student/:studentId
 * Full fee report for a single student — all assignments, installments, and payments.
 */
export const studentReport = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { studentId } = studentParamSchema.parse(req.params);
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        // Validate student belongs to this school
        const student = await prisma.student.findFirst({
            where: { id: studentId, school_id: user.schoolId, is_deleted: false },
            select: {
                id: true,
                first_name: true,
                last_name: true,
                admission_number: true,
                classroom: { select: { id: true, name: true, section: true } },
            },
        });
        if (!student) throw new APIError({ status: 404, message: "Student not found" });

        // Fetch all fee assignments with template (components + installments) and payments in one query
        const assignments = await prisma.student_Fee_Assignment.findMany({
            where: { student_id: studentId, school_id: user.schoolId, is_deleted: false },
            include: {
                template: {
                    include: {
                        components: { where: { is_deleted: false } },
                        installments: { where: { is_deleted: false }, orderBy: { due_date: 'asc' } },
                    },
                },
                payments: { where: { is_deleted: false } },
            },
        });

        const today = new Date();

        const assignmentReports = assignments.map((assignment) => {
            const { template, payments } = assignment;

            // Total annual amount = sum of ALL components in the template
            const totalAnnual = template.components.reduce(
                (sum, c) => sum + Number(c.amount),
                0
            );

            // Total paid across ALL installments for this assignment
            const totalPaid = payments.reduce(
                (sum, p) => sum + Number(p.amount_paid),
                0
            );

            const totalPending = Math.max(0, totalAnnual - totalPaid);

            // Per-installment breakdown
            const installmentReports = template.installments.map((installment) => {
                const amountDue = totalAnnual; // each installment covers the full template amount
                const amountPaid = payments
                    .filter((p) => p.installment_id === installment.id)
                    .reduce((sum, p) => sum + Number(p.amount_paid), 0);

                const dueDate = new Date(installment.due_date);
                let status: string;
                if (amountPaid >= amountDue) {
                    status = 'PAID';
                } else if (amountPaid > 0) {
                    status = dueDate < today ? 'OVERDUE' : 'PARTIAL';
                } else {
                    status = dueDate < today ? 'OVERDUE' : 'PENDING';
                }

                return {
                    installment_id: installment.id,
                    label: installment.label,
                    due_date: installment.due_date,
                    amount_due: amountDue,
                    amount_paid: amountPaid,
                    status,
                };
            });

            return {
                assignment_id: assignment.id,
                template_id: template.id,
                template_name: template.name,
                academic_year: template.academic_year,
                total_annual: totalAnnual,
                total_paid: totalPaid,
                total_pending: totalPending,
                installments: installmentReports,
            };
        });

        sendResponse(res, {
            statusCode: 200,
            data: {
                student,
                assignments: assignmentReports,
            },
        });
    } catch (error) {
        next(error);
    }
};

/**
 * GET /fee-report/classroom/:classroomId
 * Aggregate fee report for all students in a classroom.
 */
export const classroomReport = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { classroomId } = classroomParamSchema.parse(req.params);
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        // Validate classroom belongs to this school
        const classroom = await prisma.classroom.findFirst({
            where: { id: classroomId, school_id: user.schoolId, is_deleted: false },
            select: { id: true, name: true, section: true, academic_year: true },
        });
        if (!classroom) throw new APIError({ status: 404, message: "Classroom not found" });

        // Fetch all students in classroom with their assignments + payments in one query (no N+1)
        const students = await prisma.student.findMany({
            where: { classroom_id: classroomId, school_id: user.schoolId, is_deleted: false },
            select: {
                id: true,
                first_name: true,
                last_name: true,
                admission_number: true,
                fee_assignments: {
                    where: { is_deleted: false },
                    include: {
                        template: {
                            include: {
                                components: { where: { is_deleted: false } },
                                installments: { where: { is_deleted: false } },
                            },
                        },
                        payments: { where: { is_deleted: false } },
                    },
                },
            },
        });

        const today = new Date();
        let totalCollected = 0;
        let totalAnnualAll = 0;
        let studentsWithOverdue = 0;

        const studentSummaries = students.map((student) => {
            let studentTotalAnnual = 0;
            let studentTotalPaid = 0;
            let hasOverdue = false;

            for (const assignment of student.fee_assignments) {
                const templateAnnual = assignment.template.components.reduce(
                    (sum, c) => sum + Number(c.amount),
                    0
                );
                const assignmentPaid = assignment.payments.reduce(
                    (sum, p) => sum + Number(p.amount_paid),
                    0
                );

                studentTotalAnnual += templateAnnual;
                studentTotalPaid += assignmentPaid;

                // Check for any overdue installment
                if (!hasOverdue) {
                    for (const installment of assignment.template.installments) {
                        const installmentPaid = assignment.payments
                            .filter((p) => p.installment_id === installment.id)
                            .reduce((sum, p) => sum + Number(p.amount_paid), 0);

                        const dueDate = new Date(installment.due_date);
                        if (installmentPaid < templateAnnual && dueDate < today) {
                            hasOverdue = true;
                            break;
                        }
                    }
                }
            }

            totalAnnualAll += studentTotalAnnual;
            totalCollected += studentTotalPaid;
            if (hasOverdue) studentsWithOverdue++;

            return {
                student_id: student.id,
                first_name: student.first_name,
                last_name: student.last_name,
                admission_number: student.admission_number,
                total_annual: studentTotalAnnual,
                total_paid: studentTotalPaid,
                total_pending: Math.max(0, studentTotalAnnual - studentTotalPaid),
                has_overdue: hasOverdue,
            };
        });

        const totalPending = Math.max(0, totalAnnualAll - totalCollected);

        sendResponse(res, {
            statusCode: 200,
            data: {
                classroom,
                total_students: students.length,
                total_collected: totalCollected,
                total_pending: totalPending,
                students_with_overdue: studentsWithOverdue,
                students: studentSummaries,
            },
        });
    } catch (error) {
        next(error);
    }
};

/**
 * GET /fee-report/summary
 * School-wide fee aggregation.
 */
export const summaryReport = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as AuthenticatedRequest).user;
        if (!user?.schoolId) throw new APIError({ status: 400, message: "School ID is required" });

        const schoolId = user.schoolId;

        // Sum all non-deleted payments for this school
        const paymentsAggregate = await prisma.fee_Payment.aggregate({
            where: { school_id: schoolId, is_deleted: false },
            _sum: { amount_paid: true },
        });

        const totalCollected = Number(paymentsAggregate._sum.amount_paid ?? 0);

        // To compute total_pending and overdue_count we need assignments + templates + installments
        // Fetch all assignments with their template components, installments, and payments
        const assignments = await prisma.student_Fee_Assignment.findMany({
            where: { school_id: schoolId, is_deleted: false },
            include: {
                template: {
                    include: {
                        components: { where: { is_deleted: false } },
                        installments: { where: { is_deleted: false } },
                    },
                },
                payments: { where: { is_deleted: false } },
            },
        });

        const today = new Date();
        let totalAnnual = 0;
        let overdueCount = 0;

        // Track which students already counted as overdue to avoid double-counting
        const overdueStudentIds = new Set<number>();

        for (const assignment of assignments) {
            const templateAnnual = assignment.template.components.reduce(
                (sum, c) => sum + Number(c.amount),
                0
            );
            totalAnnual += templateAnnual;

            if (!overdueStudentIds.has(assignment.student_id)) {
                for (const installment of assignment.template.installments) {
                    const installmentPaid = assignment.payments
                        .filter((p) => p.installment_id === installment.id)
                        .reduce((sum, p) => sum + Number(p.amount_paid), 0);

                    const dueDate = new Date(installment.due_date);
                    if (installmentPaid < templateAnnual && dueDate < today) {
                        overdueStudentIds.add(assignment.student_id);
                        break;
                    }
                }
            }
        }

        overdueCount = overdueStudentIds.size;
        const totalPending = Math.max(0, totalAnnual - totalCollected);

        sendResponse(res, {
            statusCode: 200,
            data: {
                total_collected: totalCollected,
                total_pending: totalPending,
                overdue_count: overdueCount,
            },
        });
    } catch (error) {
        next(error);
    }
};
