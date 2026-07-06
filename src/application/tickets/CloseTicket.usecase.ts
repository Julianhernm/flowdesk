import { Ticket } from '../../../generated/prisma/client'
import { ITicketRepository } from '@domain/repositories/ITicketRepository'
import { RequestingUser } from '@domain/entities/RequestingUser'
import { TicketStatusVO } from '@domain/value-objects/TicketStatus'
import { NotFoundError } from '@shared/errors/AppError'
import { assertSameOrganization } from '@application/shared/assertSameOrganization'

export class CloseTicketUseCase {
    constructor(private readonly ticketRepo: ITicketRepository) { }

    async execute(ticketId: string, requestingUser: RequestingUser): Promise<Ticket> {
        const ticket = await this.ticketRepo.findById(ticketId)
        if (!ticket) throw new NotFoundError('Ticket')
        assertSameOrganization(ticket.organizationId, requestingUser)

        const newStatus = TicketStatusVO.from(ticket.status).transitionTo('closed')

        return this.ticketRepo.update(ticketId, {
            status: newStatus.getValue(),
            closedAt: new Date(),
        })
    }
}