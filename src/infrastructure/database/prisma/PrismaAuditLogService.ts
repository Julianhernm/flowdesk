import { prisma } from "./client";
import { IAuditLogService, AuditLogEntry } from "@application/shared/IAuditLogService";
import { logger } from "@shared/logger";
import { Prisma } from "../../../../generated/prisma/client";

export class PrismaAuditLogService implements IAuditLogService {
    async log(entry: AuditLogEntry): Promise<void> {
        try {
            await prisma.auditLog.create({
                data: {
                    ticketId:       entry.ticketId,
                    actorId:        entry.actorId,
                    action:         entry.action,
                    previousValue:  (entry.previousValue ?? {}) as Prisma.InputJsonValue,
                    newValue:       (entry.newValue ?? {}) as Prisma.InputJsonValue
                }
            })
        } catch (error) {
            logger.error({ message: 'Failed to write audit log', error, entry})
        }
    }
}