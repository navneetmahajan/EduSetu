import type { NextFunction, Request, Response } from "express";
import prisma from "../utils/prisma.js";
import APIError from "../utils/APIError.js";
import { sendResponse } from "../utils/sendResponse.js";
import { paginate } from "../utils/paginate.js";
import { idParamSchema } from "../validators/commonValidators.js";
import { createSchema, listSchema, updateSchema, type CreateSchoolInput, type UpdateSchoolInput } from "../validators/schoolValidators.js";
import { ENTITY_TYPE, Prisma } from "@prisma/client";
import { ACTION_TYPE, createLog } from "../utils/logs.js";

// Extended Request type with authenticated user
interface AuthenticatedRequest extends Request {
    user?: { id: number; role: string; schoolId?: number };
}

export const show = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const { id } = idParamSchema.parse(req.params);

        // Tenant isolation: only platform admins may touch a school other than their own
        if (req.user?.role !== 'SUPERADMIN' && req.user?.schoolId !== id) {
            throw new APIError({ status: 404, message: "School not found" });
        }

        const school = await prisma.school.findFirst({
            where: {
                id, is_deleted: false
            },
            select: {
                id: true,
                name: true,
                code: true,
                affiliation_board: true,
                affiliation_number: true,
                school_type: true,
                establishment_year: true,
                mobile_number: true,
                email: true,
                subscription_plan: true,
                is_active: true,
                created_at: true,
                address: true,
                _count: {
                    select: {
                        students: { where: { is_deleted: false } },
                        teachers: { where: { is_deleted: false } },
                        classrooms: { where: { is_deleted: false } },
                        buses: { where: { is_deleted: false } },
                    }
                }
            }
        });

        if (!school) throw new APIError({ status: 404, message: "School not found" });

        sendResponse(res, {
            statusCode: 200, message: "School retrieved successfully", data: school
        })
    } catch (error) {
        next(error);
    }
}

export const allSchools = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const query = listSchema.parse(req.query);
        const _whereCondition: Prisma.SchoolWhereInput = { is_deleted: false };

        if (query.is_active !== undefined) _whereCondition.is_active = query.is_active === 'true';
        if (query.name) _whereCondition.name = { contains: query.name, mode: 'insensitive' };
        if (query.school_type) _whereCondition.school_type = query.school_type;

        const result = await paginate('school', req.query as Record<string, unknown>, {
            where: _whereCondition,
            select: {
                id: true,
                name: true,
                code: true,
                affiliation_board: true,
                affiliation_number: true,
                school_type: true,
                establishment_year: true,
                country_code: true,
                mobile_number: true,
                email: true,
                subscription_plan: true,
                is_active: true,
                created_at: true,
                address: {
                    select: {
                        id: true,
                        street: true,
                        landmark: true,
                        city: true,
                        state: true,
                        pincode: true,
                        country: true
                    }
                },
                _count: {
                    select: {
                        students: { where: { is_deleted: false } },
                        teachers: { where: { is_deleted: false } },
                        classrooms: { where: { is_deleted: false } },
                        buses: { where: { is_deleted: false } },
                    }
                }
            },
        });

        sendResponse(res, {
            message: "Schools fetched successfully",
            statusCode: 200,
            data: result
        })
    } catch (error) {
        next(error);
    }
}

export const create = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
        const payload = createSchema.parse(req.body);
        const userId = req.user!.id;

        // 3. Use transaction to ensure atomicity (address + school created together or not at all)
        const school = await prisma.$transaction(async (tx) => {
            const address = await tx.address.create({
                data: {
                    street: payload.address.street ?? null,
                    landmark: payload.address.landmark ?? null,
                    city: payload.address.city,
                    state: payload.address.state,
                    pincode: payload.address.pincode,
                    country: payload.address.country,
                }
            });

            // Create school with address reference
            const createdSchool = await tx.school.create({
                data: {
                    name: payload.name,
                    code: payload.code,
                    affiliation_board: payload.affiliation_board ?? null,
                    affiliation_number: payload.affiliation_number ?? null,
                    school_type: payload.school_type,
                    establishment_year: payload.establishment_year ?? null,
                    subscription_plan: payload.subscription_plan,
                    is_active: payload.is_active,
                    email: payload.email,
                    country_code: payload.country_code,
                    mobile_number: payload.mobile_number,
                    address_id: address.id,
                    created_by: userId,
                },
                include: {
                    address: true,
                }
            });

            await createLog({
                entity_id: createdSchool.id,
                entity_type: ENTITY_TYPE.SCHOOL,
                school_id: createdSchool.id,
                after_data: createdSchool,
                action_type: ACTION_TYPE.CREATE,
                user_id: userId
            }, tx)

            return createdSchool;
        });

        sendResponse(res, {
            message: "School created successfully",
            statusCode: 201,
            data: school
        });

    } catch (error) {
        next(error);
    }
}

export const update = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
        const payload = updateSchema.parse(req.body);
        const { id } = idParamSchema.parse(req.params);

        // Tenant isolation: only platform admins may touch a school other than their own
        if (req.user?.role !== 'SUPERADMIN' && req.user?.schoolId !== id) {
            throw new APIError({ status: 404, message: "School not found" });
        }
        const userId = req.user!.id;

        const isSchoolExists = await prisma.school.findUnique({ where: { id, is_deleted: false } });
        if (!isSchoolExists) throw new APIError({ status: 404, message: "The school does not exist" });

        const authReq = req as AuthenticatedRequest;
        if (authReq.user?.role !== 'SUPERADMIN') {
            if (payload.is_active !== undefined) {
                throw new APIError({ status: 403, message: "Only platform admin can change school activation status" });
            }
            if (payload.subscription_plan !== undefined) {
                throw new APIError({ status: 403, message: "Only platform admin can change subscription plan" });
            }
        }

        // Separate address from school fields
        const { address, ...schoolData } = payload;

        const updatedSchool = await prisma.$transaction(async (tx) => {
            // Update address if provided
            if (address && isSchoolExists.address_id) {
                const addressData = Object.fromEntries(Object.entries(address).filter(([, v]) => v !== undefined)
                ) as Prisma.AddressUpdateInput;

                await tx.address.update({ data: addressData, where: { id: isSchoolExists.address_id } });
            }

            // Update school fields
            const updatedSchool = await tx.school.update({
                where: { id },
                data: schoolData as Prisma.SchoolUpdateInput,
                include: { address: true },
            });

            await createLog({
                entity_id: isSchoolExists.id,
                entity_type: ENTITY_TYPE.SCHOOL,
                action_type: ACTION_TYPE.UPDATE,
                school_id: isSchoolExists.id,
                user_id: userId,
                before_data: isSchoolExists,
                after_data: updatedSchool
            }, tx);

            return updatedSchool;
        });

        sendResponse(res, {
            statusCode: 200,
            message: "School updated successfully",
            data: updatedSchool,
        });
    } catch (error) {
        next(error);
    }
}

export const stats = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const [schoolCounts, studentCount, teacherCount, planCounts] = await Promise.all([
            prisma.school.groupBy({
                by: ['is_active'],
                where: { is_deleted: false },
                _count: true,
            }),
            prisma.student.count({ where: { is_deleted: false } }),
            prisma.teacher.count({ where: { is_deleted: false } }),
            prisma.school.groupBy({
                by: ['subscription_plan'],
                where: { is_deleted: false },
                _count: true,
            }),
        ]);

        const activeSchools = schoolCounts.find(g => g.is_active === true)?._count ?? 0;
        const inactiveSchools = schoolCounts.find(g => g.is_active === false)?._count ?? 0;

        const schoolsByPlan: Record<string, number> = {};
        for (const g of planCounts) {
            schoolsByPlan[g.subscription_plan] = g._count;
        }

        sendResponse(res, {
            statusCode: 200,
            message: "Platform stats retrieved successfully",
            data: {
                totalSchools: activeSchools + inactiveSchools,
                activeSchools,
                inactiveSchools,
                totalStudents: studentCount,
                totalTeachers: teacherCount,
                schoolsByPlan,
            }
        });
    } catch (error) {
        next(error);
    }
};

export const remove = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
        const { id } = idParamSchema.parse(req.params);
        const userId = req.user!.id;

        const isSchoolExists = await prisma.school.findUnique({ where: { id, is_deleted: false } });
        if (!isSchoolExists) throw new APIError({ status: 404, message: "School not found" });

        await prisma.$transaction(async (tx) => {
            await tx.school.update({ where: { id: isSchoolExists.id }, data: { is_deleted: true, deleted_at: new Date() } });

            await createLog({
                entity_id: isSchoolExists.id,
                entity_type: ENTITY_TYPE.SCHOOL,
                action_type: ACTION_TYPE.DELETE,
                school_id: isSchoolExists.id,
                user_id: userId,
                before_data: isSchoolExists
            }, tx);
        });

        sendResponse(res, { statusCode: 200, message: "School Deleted Successfully" })
    } catch (error) {
        next(error);
    }
}