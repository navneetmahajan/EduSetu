
import { paginationSchema } from "../validators/paginateValidator.js";
import prisma from "./prisma.js"

interface PaginatedResults<T> {
    data: T[];
    meta: {
        totalCount: number,
        totalPages: number,
        currentPage: number,
        itemsPerPage: number;
        hasNextPage: boolean
    }
}

interface PaginateOptions {
    where?: Record<string, unknown>;
    select?: Record<string, boolean | object>;
    include?: Record<string, boolean | object>;
}
type PrismaModelName = Exclude<keyof typeof prisma, `$${string}` | symbol>

async function paginate<T>(
    model: PrismaModelName,
    queryParams: Record<string, unknown>,
    options: PaginateOptions,
): Promise<PaginatedResults<T>> {
    try {
        const { page, limit, sort_by, sort_order } = paginationSchema.parse(queryParams);
        const orderBy = sort_by ? { [sort_by]: sort_order } : { id: 'desc' };

        const delegate = (prisma as any)[model];

        const [totalCount, data] = await Promise.all([
            delegate.count({ where: options?.where }),
            delegate.findMany({
                where: options?.where,
                ...(options?.select ? { select: options.select } : {}),
                ...(options?.include ? { include: options.include } : {}),
                orderBy,
                skip: (page - 1) * limit,
                take: limit
            })
        ]);

        const totalPages: number = Math.ceil(totalCount / limit);

        return {
            data,
            meta: {
                totalCount,
                totalPages,
                currentPage: page,
                itemsPerPage: limit,
                hasNextPage: page < totalPages
            }
        }
    } catch (error) {
        throw error;
    }
}

export { paginate };
export type { PaginatedResults, PaginateOptions };