import { Message } from "../../../generated/prisma/client";
import { IMessageRepository } from "@domain/repositories/IMessageRepository";
import { ITicketRepository } from "@domain/repositories/ITicketRepository";
import { RequestingUser } from "@domain/entities/RequestingUser";
import { NotFoundError } from "@shared/errors/AppError";
import { assertSameOrganization } from "@application/shared/assertSameOrganization";

export class ListMessagesUseCase {
    constructor(
        private readonly messageRepo: IMessageRepository,
        private readonly ticketRepo: ITicketRepository,
    ) { }

    async execute(
        ticketId: string,
        requestingUser: RequestingUser
    ): Promise<Message[]> {
        // Verify that ticket exists and belongs to the same organization
        const ticket = await this.ticketRepo.findById(ticketId)
        if (!ticket) throw new NotFoundError('Ticket');
        assertSameOrganization(ticket.organizationId, requestingUser)

        // Customers can only see their own tickets
        if (
            requestingUser.role === 'customer' &&
            ticket.createdById !== requestingUser.id
        ) {
            throw new NotFoundError('Ticket')
        }

        // Only agents and admins can see internal messages
        const includeInternal = requestingUser.role !== 'customer'
        console.log('role: ', requestingUser.role, 'includeInternal: ', includeInternal)
        return this.messageRepo.findByTicketId(ticketId, includeInternal)
    }
}