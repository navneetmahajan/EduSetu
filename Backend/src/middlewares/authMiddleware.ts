import type { NextFunction, Request, Response } from "express";
import jwt, { type JwtPayload } from "jsonwebtoken";
import APIError from "../utils/APIError.js";
import prisma from "../utils/prisma.js";
import { emitFailedAuthEvent } from "../permissions/auditEmitter.js";

interface DecodedToken extends JwtPayload {
    id: number;
    role: string;
    schoolId?: number;
}

/**
 * Authentication middleware — verifies JWT and attaches user to request.
 *
 * This middleware ONLY handles identity verification.
 * Authorization (permission checks) is handled by requirePermission() middleware.
 *
 * Usage:
 *   router.get('/', isAuth(), requirePermission('student:list'), handler);
 *   router.get('/', isAuth(), handler);  // auth-only, no permission check
 */
export const isAuth = () =>
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const authHeader = req.headers.authorization;
            if (!authHeader || !authHeader.startsWith('Bearer ')) {
                throw new APIError({ status: 401, message: "Access token missing" });
            }

            const token = authHeader.split(' ')[1];
            if (!token) {
                throw new APIError({ status: 401, message: "Not authorized to access this route" });
            }

            const secret = process.env.JWT_ACCESS_TOKEN_SECRET_KEY;
            if (!secret) {
                throw new APIError({ status: 500, message: "JWT secret is not defined" });
            }

            const decoded = jwt.verify(token, secret) as DecodedToken;
            if (!decoded || !decoded.id) {
                throw new APIError({ status: 401, message: "Invalid token" });
            }

            const currentUser = await prisma.user.findUnique({
                where: { id: decoded.id },
                select: { id: true, role: true }
            });

            if (!currentUser) {
                throw new APIError({ status: 401, message: "The user belonging to this token no longer exists" });
            }

            req.user = decoded;
            next();

        } catch (error) {
            const auditExtra = { ip: req.ip, userAgent: req.headers['user-agent'] };

            if (error instanceof jwt.JsonWebTokenError) {
                emitFailedAuthEvent('invalid_token', auditExtra);
                return next(new APIError({ status: 401, message: "Invalid token. Please log in again." }));
            }
            if (error instanceof jwt.TokenExpiredError) {
                emitFailedAuthEvent('expired_token', auditExtra);
                return next(new APIError({ status: 401, message: "Your token has expired. Please log in again." }));
            }
            next(error);
        }
    };
