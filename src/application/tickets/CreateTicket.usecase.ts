// src/application/tickets/CreateTicket.usecase.ts

import { Ticket, TicketPriority } from '../../../generated/prisma/client'
import { ITicketRepository } from '@domain/repositories/ITicketRepository'
import { RequestingUser } from '@domain/entities/RequestingUser'
import { enqueueJob } from '@infrastructure/queue/BullMQClient'
import { flowdeskQueue } from '@infrastructure/queue/BullMQClient'
import { AudiAction, AudiActions } from '@domain/constants/AudiActions'
import { IJobQueue } from '@application/shared/IJobQueue'
import { IAuditLogService } from '@application/shared/IAuditLogService'

interface CreateTicketInput {
    title: string
    description: string
    priority?: TicketPriority
}

export class CreateTicketUseCase {
    constructor(
        private readonly ticketRepo: ITicketRepository,
        private readonly jobQueue: IJobQueue,
        private readonly auditLog: IAuditLogService
    ) { }

    async execute(
        input: CreateTicketInput,
        requestingUser: RequestingUser,
    ): Promise<Ticket> {
        const ticket = await this.ticketRepo.create({
            organizationId: requestingUser.orgId,
            createdById: requestingUser.id,
            title: input.title,
            description: input.description,
            priority: input.priority ?? 'medium',
        })

        // Audit log
        await this.auditLog.log({
            ticketId: ticket.id,
            actorId: requestingUser.id,
            action: AudiActions.TICKET_CREATED,
            newValue: { title: ticket.title, priority: ticket.priority}
        })

        // Programar escalación automática según la prioridad
        const delayMs = getSLADelay(input.priority ?? 'medium')

        await flowdeskQueue.add(
            'ticket.escalation',
            {
                type: 'ticket.escalation',
                data: { ticketId: ticket.id, organizationId: ticket.organizationId },
            },
            { delay: delayMs }  // BullMQ ejecuta este job después del delay
        )

        return ticket
    }
}

// SLA por prioridad en milisegundos
function getSLADelay(priority: string): number {
    const sla: Record<string, number> = {
        urgent:     3000,                   // 3 segundos
        high:       4 * 60 * 60 * 1000,     // 4 horas
        medium:     24 * 60 * 60 * 1000,    // 24 horas
        low:        72 * 60 * 60 * 1000,    // 72 horas
    }
    return sla[priority] ?? sla['medium'] as number
}