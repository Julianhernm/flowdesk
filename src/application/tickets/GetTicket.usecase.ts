// src/application/tickets/GetTicket.usecase.ts

import { Ticket } from '../../../generated/prisma/client'
import { RequestingUser } from '@domain/entities/RequestingUser'
import { NotFoundError } from '@shared/errors/AppError'

interface ITicketRepository {
    findById(id: string): Promise<Ticket | null>
}

export class GetTicketUseCase {
    constructor(private readonly ticketRepo: ITicketRepository) { }

    async execute(ticketId: string, requestingUser: RequestingUser): Promise<Ticket> {
        const ticket = await this.ticketRepo.findById(ticketId)
        if (!ticket) throw new NotFoundError('Ticket')

        if (
            requestingUser.role === 'customer' &&
            ticket.createdById !== requestingUser.id
        ) {
            throw new NotFoundError('Ticket')
        }

        if (ticket.organizationId !== requestingUser.orgId) {
            throw new NotFoundError('Ticket')
        }

        return ticket
    }
}