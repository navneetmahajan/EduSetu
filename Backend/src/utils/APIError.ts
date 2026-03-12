export class APIError extends Error {
    public statusCode: number;
    public isOperational: boolean;

    constructor({ status, message }: { status: number; message: string }) {
        super(message);
        this.statusCode = status;
        this.isOperational = true; // Distinguishes operational errors from programming errors
        Error.captureStackTrace(this, this.constructor);
    }
}

export default APIError;