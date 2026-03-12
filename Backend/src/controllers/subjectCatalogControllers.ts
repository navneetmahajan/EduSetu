import type { NextFunction, Request, Response } from "express";
import { idParamSchema } from "../validators/commonValidators.js";
import prisma from "../utils/prisma.js";
import APIError from "../utils/APIError.js";
import { sendResponse } from "../utils/sendResponse.js";
import { createSchema, updateSchema, listSchema } from "../validators/subjectCatalogValidators.js";
import { Prisma } from "@prisma/client";

export const show = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = idParamSchema.parse(req.params);

        const catalog = await prisma.subject_Catalog.findFirst({ where: { id, is_deleted: false } });
        if (!catalog) throw new APIError({ status: 404, message: "Subject catalog not found" });

        sendResponse(res, { statusCode: 200, data: catalog });
    } catch (error) {
        next(error);
    }
};

export const list = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { name, code } = listSchema.parse(req.query);

        const _whereCondition: Prisma.Subject_CatalogWhereInput = { is_deleted: false };
        if (name) _whereCondition.name = { contains: name, mode: "insensitive" };
        if (code) _whereCondition.code = { contains: code, mode: "insensitive" };

        const catalogs = await prisma.subject_Catalog.findMany({ where: _whereCondition });

        sendResponse(res, { statusCode: 200, data: catalogs });
    } catch (error) {
        next(error);
    }
};

export const create = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const payload = createSchema.parse(req.body);

        const isDuplicate = await prisma.subject_Catalog.findFirst({ where: { code: payload.code } });
        if (isDuplicate) throw new APIError({ status: 409, message: "A subject with this code already exists" });

        const catalog = await prisma.subject_Catalog.create({
            data: {
                name: payload.name,
                code: payload.code,
                description: payload.description ?? null,
            }
        });

        sendResponse(res, { statusCode: 201, message: "Subject catalog created successfully", data: catalog });
    } catch (error) {
        next(error);
    }
};

export const update = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const payload = updateSchema.parse(req.body);
        const { id } = idParamSchema.parse(req.params);

        const isCatalogExists = await prisma.subject_Catalog.findFirst({ where: { id, is_deleted: false } });
        if (!isCatalogExists) throw new APIError({ status: 404, message: "Subject catalog not found" });

        if (payload.code && payload.code !== isCatalogExists.code) {
            const isTaken = await prisma.subject_Catalog.findFirst({ where: { code: payload.code } });
            if (isTaken) throw new APIError({ status: 409, message: "A subject with this code already exists" });
        }

        const catalogData = Object.fromEntries(
            Object.entries(payload).filter(([, v]) => v !== undefined)
        ) as Prisma.Subject_CatalogUpdateInput;

        await prisma.subject_Catalog.update({ where: { id: isCatalogExists.id }, data: catalogData });

        sendResponse(res, { statusCode: 200, message: "Subject catalog updated successfully" });
    } catch (error) {
        next(error);
    }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = idParamSchema.parse(req.params);

        const isCatalogExists = await prisma.subject_Catalog.findFirst({ where: { id, is_deleted: false } });
        if (!isCatalogExists) throw new APIError({ status: 404, message: "Subject catalog not found" });

        await prisma.subject_Catalog.update({
            where: { id: isCatalogExists.id },
            data: { is_deleted: true, deleted_at: new Date() }
        });

        sendResponse(res, { statusCode: 200, message: "Subject catalog deleted successfully" });
    } catch (error) {
        next(error);
    }
};
