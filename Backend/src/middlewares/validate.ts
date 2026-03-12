import type { ZodObject, ZodRawShape } from "zod";
import type { Request, Response, NextFunction } from "express";

type ValidationTarget = 'body' | 'params' | 'query';

export const validate =
    (schema: ZodObject<ZodRawShape>, target: ValidationTarget = 'body') =>
        (req: Request, res: Response, next: NextFunction) => {
            try {
                const parsed = schema.parse(req[target]);
                req[target] = parsed;
                next();
            } catch (err: any) {
                return res.status(400).json({
                    message: "Validation failed",
                    errors: err.errors
                });
            }
        };
