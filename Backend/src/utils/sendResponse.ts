import type { Response } from 'express';

interface ResponsePayload {
    statusCode?: number;
    message?: string;
    data?: any;
}

/**
 * Standardized success response handler
 * @param res - Express Response object
 * @param payload - Response payload containing statusCode, message, and data
 */
export const sendResponse = (
    res: Response,
    { statusCode = 200, message = 'Success', data = null }: ResponsePayload
): Response => {
    return res.status(statusCode).json({
        success: statusCode >= 200 && statusCode < 300,
        status: statusCode,
        message,
        data,
    });
};