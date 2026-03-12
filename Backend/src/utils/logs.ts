import type { ENTITY_TYPE, Prisma } from "@prisma/client"
import prisma from "./prisma.js"
import APIError from "./APIError.js"

export enum ACTION_TYPE {
    CREATE = "CREATE",
    UPDATE = "UPDATE",
    DELETE = "DELETE"
}

export interface LogData {
    action_type: ACTION_TYPE
    entity_type: ENTITY_TYPE
    entity_id: number
    school_id: number
    user_id: number
    before_data?: object    // optional — null on CREATE
    after_data?: object     // optional — null on DELETE
}

type PrismaTransactionClient = Omit<typeof prisma, '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'>

export const createLog = async (data: LogData, client: PrismaTransactionClient = prisma) => {
    try {
        await client.audit_Log.create({ data });
    } catch (error) {
        throw new APIError({ status: 500, message: "Unable to create audit log" })
    }
}