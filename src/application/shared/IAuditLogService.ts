export interface AuditLogEntry {
    ticketId: string
    actorId: string
    action: string
    previousValue?: Record<string, unknown>
    newValue?: Record<string, unknown>
}

export interface IAuditLogService {
    log(entry: AuditLogEntry): Promise<void>
}