import { ZodError, type ZodObject, type ZodRawShape } from "zod";
import type { Request, Response, NextFunction } from "express";

type ValidationTarget = 'body' | 'params' | 'query';

export const validate =
    (schema: ZodObject<ZodRawShape>, target: ValidationTarget = 'body') =>
        (req: Request, res: Response, next: NextFunction) => {
            try {
                const parsed = schema.parse(req[target]);
                if (target === 'query') {
                    // Express 5 exposes req.query as a getter, so plain assignment throws
                    Object.defineProperty(req, 'query', { value: parsed, writable: true, configurable: true, enumerable: true });
                } else {
                    req[target] = parsed as any;
                }
                next();
            } catch (err) {
                if (!(err instanceof ZodError)) return next(err);
                return res.status(400).json({
                    message: "Validation failed",
                    errors: err.issues
                });
            }
        };
