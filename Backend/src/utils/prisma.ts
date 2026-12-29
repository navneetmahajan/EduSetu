import "dotenv/config"; // must load before the client reads DATABASE_URL
import { PrismaMariaDb } from "@prisma/adapter-mariadb"; // Prisma's driver for MySQL and MariaDB
import { PrismaClient } from "@prisma/client";

const prismaClientSingleton = () => {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL must be defined in environment variables");
    return new PrismaClient({
        adapter: new PrismaMariaDb(connectionString),
        // MySQL defaults to REPEATABLE READ, where a transaction can miss changes committed while it waited for a lock
        transactionOptions: { isolationLevel: "ReadCommitted" },
    });
};

type PrismaClientSingleton = ReturnType<typeof prismaClientSingleton>;

const globalForPrisma = globalThis as unknown as {
    prisma: PrismaClientSingleton | undefined;
};

const prisma = globalForPrisma.prisma ?? prismaClientSingleton();

export default prisma;

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
