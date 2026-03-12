import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

// Type definitions
export interface AccessTokenPayload {
    userId: number;
    role: string;
    schoolId?: number | undefined;
    type: 'access';
}

export interface RefreshTokenPayload {
    userId: number;
    tokenId: string;
    type: 'refresh';
}

// Environment variable validation
const ACCESS_SECRET = process.env.JWT_ACCESS_TOKEN_SECRET_KEY;
const REFRESH_SECRET = process.env.JWT_REFRESH_TOKEN_SECRET_KEY;
const ACCESS_EXPIRY = process.env.ACCESS_TOKEN_EXPIRY || '15m';
const REFRESH_EXPIRY = process.env.REFRESH_TOKEN_EXPIRY || '7d';

if (!ACCESS_SECRET || !REFRESH_SECRET) {
    throw new Error('JWT secrets must be defined in environment variables');
}

if (ACCESS_SECRET === REFRESH_SECRET) {
    throw new Error('Access and Refresh token secrets must be different for security');
}

/**
 * Generate a short-lived access token (15 minutes)
 * @param user - User object with id, role, and optional schoolId
 * @returns Signed JWT access token
 */
export const generateAccessToken = (user: {
    id: number;
    role: string;
    schoolId?: number | undefined;
}): string => {
    const payload: AccessTokenPayload = {
        userId: user.id,
        role: user.role,
        schoolId: user.schoolId,
        type: 'access'
    }

    return jwt.sign(payload, ACCESS_SECRET!, { expiresIn: ACCESS_EXPIRY as any });
}
/**
 * Generate a long-lived refresh token (7 days)
 * @param userId - User ID
 * @param tokenId - Unique token ID for database tracking
 * @returns Signed JWT refresh token
 */
export function generateRefreshToken(userId: number, tokenId: string): string {
    const payload: RefreshTokenPayload = {
        userId,
        tokenId,
        type: 'refresh',
    };

    return jwt.sign(payload, REFRESH_SECRET!, { expiresIn: REFRESH_EXPIRY as any });
}


/**
 * Verify and decode access token
 * @param token - JWT access token string
 * @returns Decoded token payload
 * @throws Error if token is invalid or expired
 */
export function verifyAccessToken(token: string): AccessTokenPayload {
    try {
        const decoded = jwt.verify(token, ACCESS_SECRET!) as AccessTokenPayload;

        if (decoded.type !== 'access') {
            throw new Error('Invalid token type');
        }

        return decoded;
    } catch (error) {
        if (error instanceof jwt.TokenExpiredError) {
            throw new Error('Access token expired');
        }
        if (error instanceof jwt.JsonWebTokenError) {
            throw new Error('Invalid access token');
        }
        throw error;
    }
}

/**
 * Verify and decode refresh token
 * @param token - JWT refresh token string
 * @returns Decoded token payload
 * @throws Error if token is invalid or expired
 */
export function verifyRefreshToken(token: string): RefreshTokenPayload {
    try {
        const decoded = jwt.verify(token, REFRESH_SECRET!) as RefreshTokenPayload;

        if (decoded.type !== 'refresh') {
            throw new Error('Invalid token type');
        }

        return decoded;
    } catch (error) {
        if (error instanceof jwt.TokenExpiredError) {
            throw new Error('Refresh token expired');
        }
        if (error instanceof jwt.JsonWebTokenError) {
            throw new Error('Invalid refresh token');
        }
        throw error;
    }
}

/**
 * Hash a token for secure storage in database
 * Uses SHA-256 hashing to prevent token leakage from database breaches
 * @param token - Plain text token
 * @returns Hashed token
 */
export function hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
}

/**
 * Get token expiry date based on expiry string
 * @param expiryString - String like '7d', '15m', '1h'
 * @returns Date object representing expiry time
 */
export function getTokenExpiryDate(expiryString: string = REFRESH_EXPIRY): Date {
    const now = new Date();

    const match = expiryString.match(/^(\d+)([smhd])$/);
    if (!match) {
        throw new Error('Invalid expiry format');
    }

    const value = parseInt(match[1]!);
    const unit = match[2];

    switch (unit) {
        case 's':
            now.setSeconds(now.getSeconds() + value);
            break;
        case 'm':
            now.setMinutes(now.getMinutes() + value);
            break;
        case 'h':
            now.setHours(now.getHours() + value);
            break;
        case 'd':
            now.setDate(now.getDate() + value);
            break;
    }

    return now;
}
