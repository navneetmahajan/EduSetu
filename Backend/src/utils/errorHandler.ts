import type { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { APIError } from './APIError.js';

export const errorHandler = (err: Error | APIError, req: Request, res: Response, next: NextFunction): void => {
    // Check if it's our custom APIError
    if (err instanceof APIError) {
        res.status(err.statusCode).json({
            status: 'error',
            message: err.message,
            statusCode: err.statusCode
        });
        return;
    }

    // MySQL text columns have a maximum length, so over-long input is the client's mistake
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2000') {
        res.status(400).json({ status: 'error', message: 'One of the values is too long', statusCode: 400 });
        return;
    }

    // For non-APIError errors, check if they're operational
    const isOperational = (err as any).isOperational || false;
    const statusCode = (err as any).statusCode || 500;

    if (isOperational) {
        // Handle other operational errors
        res.status(statusCode).json({
            status: 'error',
            message: err.message,
            statusCode
        });
    } else {
        // Handle programming errors
        console.error('ERROR 💥', err);

        res.status(500).json({
            status: 'error',
            message: process.env.NODE_ENV === 'production'
                ? 'Something went wrong!'
                : err.message,
            ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
        });
    }
};

export default errorHandler;