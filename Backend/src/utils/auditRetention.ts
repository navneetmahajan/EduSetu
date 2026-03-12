import prisma from "./prisma.js";

const DEFAULT_RETENTION_DAYS = 90;

/**
 * Deletes Auth_Audit_Log records older than the specified retention period.
 * Call from a cron job or manual cleanup endpoint.
 *
 * @returns Number of deleted records
 */
export async function cleanupOldAuditLogs(retentionDays = DEFAULT_RETENTION_DAYS): Promise<number> {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - retentionDays);

    const result = await prisma.auth_Audit_Log.deleteMany({
        where: { created_at: { lt: cutoff } },
    });

    console.log(`[audit-retention] Deleted ${result.count} records older than ${retentionDays} days`);
    return result.count;
}
