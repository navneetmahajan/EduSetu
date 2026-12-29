import type { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcrypt';
import crypto from 'crypto';
import dotenv from 'dotenv';
import { z } from 'zod';
import { ENTITY_TYPE } from '@prisma/client';
import APIError from '../utils/APIError.js';
import prisma from '../utils/prisma.js';
import { generateAccessToken, generateRefreshToken, hashToken, getTokenExpiryDate } from '../utils/tokenUtils.js';
import { sendResponse } from '../utils/sendResponse.js';
import { resolvePermissions } from '../permissions/engine.js';
import { paginate } from '../utils/paginate.js';
import { signInSchema, registerSchema, updateSchema } from '../validators/userValidators.js';
import { ACTION_TYPE, createLog } from '../utils/logs.js';

dotenv.config();

// Extended Request type with authenticated user
interface AuthenticatedRequest extends Request {
    user?: { id: number; role: string; schoolId?: number };
}

/**
 * User signin with access + refresh token generation
 */
export const signIn = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const { country_code, mobile_number, password } = req.body;

        // Validate input
        if (!country_code || !mobile_number || !password) {
            throw new APIError({
                status: 400,
                message: 'Country code, mobile number and password are required'
            });
        }

        // Find user by compound unique key (country_code + mobile_number)
        const user = await prisma.user.findFirst({
            where: { country_code, mobile_number },
            include: {
                teacher: { select: { school_id: true } },
                parent_profile: {
                    include: {
                        student_relationships: {
                            where: { is_deleted: false },
                            select: { school_id: true },
                        },
                    },
                },
                bus_staff: { select: { school_id: true } },
                memberships: { where: { is_active: true }, select: { school_id: true }, orderBy: { id: 'asc' } },
            },
        });

        // Verify password
        const isPasswordValid = user && !user.is_deleted ? await bcrypt.compare(password, user.password) : await bcrypt.compare(password, '$2b$10$dummyhashtopreventtimingattack');
        if (!user || user.is_deleted || !isPasswordValid) {
            throw new APIError({
                status: 401,
                message: 'Invalid credentials'
            });
        }

        // Determine schoolId(s) based on user role
        let schoolId: number | undefined;
        let schools: number[] = [];

        if (user.teacher) {
            schoolId = user.teacher.school_id;
            schools = [schoolId];
        } else if (user.bus_staff) {
            schoolId = user.bus_staff.school_id;
            schools = [schoolId];
        } else if (user.parent_profile) {
            // Parent can have children in multiple schools — derive from relationships
            schools = [...new Set(
                user.parent_profile.student_relationships.map(rel => rel.school_id)
            )];
            schoolId = schools[0]; // default to first school
        }

        // Owners and admins may have no teacher/staff/parent profile, only a membership
        schools = [...new Set([...schools, ...user.memberships.map(m => m.school_id)])];
        schoolId ??= schools[0];

        // Generate access token (15 minutes)
        const accessToken = generateAccessToken({ id: user.id, role: user.role, schoolId });

        // Generate refresh token (7 days)
        const tokenId = crypto.randomUUID();
        const refreshToken = generateRefreshToken(user.id, tokenId);
        const hashedToken = hashToken(refreshToken);

        // Store refresh token in database
        await prisma.refresh_Token.create({
            data: {
                id: tokenId,
                token: hashedToken,
                user_id: user.id,
                expires_at: getTokenExpiryDate(),
            },
        });

        // Set refresh token as HttpOnly cookie
        res.cookie('refreshToken', refreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax',
            maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
            path: '/api/auth',
        });

        // Send access token in response
        sendResponse(res, {
            statusCode: 200,
            message: 'Login successful',
            data: {
                accessToken,
                user: {
                    id: user.id,
                    name: `${user.first_name} ${user.last_name}`,
                    email: user.email,
                    role: user.role,
                    schoolId,
                    schools, // all available schools (for multi-school parents)
                },
            },
        });
    } catch (error) {
        next(error);
    }
};

export const register = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const {
            first_name,
            middle_name,
            last_name,
            mobile_number,
            email,
            password,
            country_code
        } = req.body;

        // Check existing user
        const existing = await prisma.user.findFirst({
            where: {
                OR: [
                    { mobile_number },
                    { email }
                ]
            }
        });

        if (existing) {
            throw new APIError({
                status: 409,
                message: "User already exists"
            });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Create user
        const user = await prisma.user.create({
            data: {
                first_name,
                middle_name: middle_name || null,
                last_name: last_name || null,
                mobile_number,
                email,
                password: hashedPassword,
                country_code
            }
        });

        sendResponse(res, {
            statusCode: 201,
            message: "User registered successfully",
            data: { userId: user.id }
        });

    } catch (error) {
        next(error);
    }
};

export const getAllUsers = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const result = await paginate('user', req.query as Record<string, unknown>, {
            where: { is_deleted: false },
            select: { first_name: true, middle_name: true, last_name: true, mobile_number: true, country_code: true, email: true }
        });

        sendResponse(res, {
            statusCode: 200,
            message: "Users retrieved successfully",
            data: result
        });
    } catch (error) {
        next(error);
    }
}

/**
 * Current user's permissions in their active school. Used by the frontend for UI visibility only.
 */
export const myPermissions = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
        const { id, schoolId } = req.user!;
        const resolved = await resolvePermissions(id, schoolId ?? 0);

        sendResponse(res, {
            statusCode: 200,
            data: resolved ?? { permissions: [], isOwner: false, isPlatformAdmin: false }
        });
    } catch (error) {
        next(error);
    }
}

export const show = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;

        const isUserExists = await prisma.user.findFirst({
            where: { is_deleted: false, id: Number(id) },
            select: {
                id: true, first_name: true, middle_name: true, last_name: true, mobile_number: true, email: true, country_code: true, role: true
            }
        })

        if (!isUserExists) throw new APIError({ status: 404, message: "The user does not exists" });

        sendResponse(res, {
            statusCode: 200,
            message: "User details retrieved successfully",
            data: isUserExists
        });
    }
    catch (error) {
        next(error);
    }
}

export const deleteUser = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        const currentUser = req.user!;

        const isUserExists = await prisma.user.findFirst({
            where: { is_deleted: false, id: Number(id) }
        })

        if (!isUserExists) throw new APIError({ status: 404, message: "The User does not exists" });

        await prisma.$transaction(async (tx) => {
            // Lock the user first so they cannot be made an owner while being deleted
            await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${isUserExists.id} FOR NO KEY UPDATE`;
            const owned = await tx.user_School_Membership.findFirst({
                where: { user_id: isUserExists.id, is_owner: true, school: { is_deleted: false } },
                select: { id: true },
            });
            if (owned) throw new APIError({ status: 409, message: "This user owns a school. Transfer ownership first." });

            await tx.user.update({ data: { is_deleted: true, deleted_at: new Date() }, where: { id: isUserExists.id } });

            if (currentUser.schoolId) {
                await createLog({
                    entity_id: isUserExists.id,
                    entity_type: ENTITY_TYPE.USER,
                    action_type: ACTION_TYPE.DELETE,
                    school_id: currentUser.schoolId,
                    user_id: currentUser.id,
                    before_data: isUserExists
                }, tx);
            }
        });

        sendResponse(res, {
            statusCode: 200,
            message: "User deleted successfully",
            data: null
        });
    } catch (error) {
        next(error);
    }
}

export const updateUser = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
        const { id } = req.params;
        const targetUserId = parseInt(id as string, 10);
        const currentUser = req.user!;

        if (!id || isNaN(targetUserId)) {
            throw new APIError({ status: 400, message: "Valid user ID is required" });
        }

        // Validate update data
        const validatedData = updateSchema.parse(req.body);

        // Remove undefined values for exactOptionalPropertyTypes compatibility
        const updateData: Record<string, string> = {};
        if (validatedData.first_name !== undefined) updateData.first_name = validatedData.first_name;
        if (validatedData.middle_name !== undefined) updateData.middle_name = validatedData.middle_name;
        if (validatedData.last_name !== undefined) updateData.last_name = validatedData.last_name;
        if (validatedData.email !== undefined) updateData.email = validatedData.email;

        if (Object.keys(updateData).length === 0) {
            throw new APIError({ status: 400, message: "No update fields provided" });
        }

        // Fetch existing user for audit log before_data
        const existingUser = await prisma.user.findUnique({
            where: { id: targetUserId, is_deleted: false }
        });

        if (!existingUser) {
            throw new APIError({ status: 404, message: "User does not exist" });
        }

        // Update user within transaction
        const updatedUser = await prisma.$transaction(async (tx) => {
            const updated = await tx.user.update({
                where: { id: targetUserId },
                data: updateData,
                select: {
                    id: true,
                    first_name: true,
                    middle_name: true,
                    last_name: true,
                    email: true,
                    mobile_number: true,
                    country_code: true,
                    role: true
                }
            });

            if (currentUser.schoolId) {
                await createLog({
                    entity_id: targetUserId,
                    entity_type: ENTITY_TYPE.USER,
                    action_type: ACTION_TYPE.UPDATE,
                    school_id: currentUser.schoolId,
                    user_id: currentUser.id,
                    before_data: existingUser,
                    after_data: updated
                }, tx);
            }

            return updated;
        });

        sendResponse(res, {
            statusCode: 200,
            message: "User updated successfully",
            data: updatedUser
        });
    } catch (error) {
        // Handle Prisma record not found error
        if (error && typeof error === 'object' && 'code' in error && error.code === 'P2025') {
            throw new APIError({ status: 404, message: "User does not exist" });
        }
        // Handle Zod validation errors
        if (error instanceof z.ZodError) {
            throw new APIError({
                status: 400,
                message: error.issues[0]?.message || 'Validation error'
            });
        }
        next(error);
    }
};