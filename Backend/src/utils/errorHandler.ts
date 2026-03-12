import type { Request, Response, NextFunction } from 'express';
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