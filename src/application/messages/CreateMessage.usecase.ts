import { Message } from "../../../generated/prisma/client";
import { IMessageRepository } from "@domain/repositories/IMessageRepository";
import { ITicketRepository } from "@domain/repositories/ITicketRepository";
import { IRealtimeService } from "@application/shared/IRealtimeService";
import { RequestingUser } from "@domain/entities/RequestingUser";
import { NotFoundError, ValidationError, ForbiddenError } from "@shared/errors/AppError";
import { assertSameOrganization } from "@application/shared/assertSameOrganization";
import { sanitizeUserInput } from "@shared/sanitize";

interface CreateMessageInput {
    ticketId: string;
    content: string;
    isInternal: boolean;
}

export class CreateMessageUseCase {
    constructor(
        private readonly messageRepo: IMessageRepository,
        private readonly ticketRepo: ITicketRepository,
        private readonly realtimeService: IRealtimeService
    ) { }

    async execute(
        input: CreateMessageInput,
        requestingUser: RequestingUser,
    ): Promise<Message> {
        // Verify that ticket exists and belongs to the same organization
        const ticket = await this.ticketRepo.findById(input.ticketId)
        if (!ticket) throw new NotFoundError('Ticket');
        assertSameOrganization(ticket.organizationId, requestingUser)

        // Verify that ticket is not closed
        if (ticket.status === 'closed') {
            throw new ValidationError('Cannot add message to a closed ticket')
        }

        // Only agents and admins can create internal messages
        const isInternal = input.isInternal ?? false
        if (isInternal && requestingUser.role === 'customer') {
            throw new ForbiddenError('Customers cannot create internal messages')
        }

        // Customers can only write on their own tickets
        if (
            requestingUser.role === 'customer' &&
            ticket.createdById !== requestingUser.id
        ) {
            throw new NotFoundError('Ticket')
        }

        const sanitizedContent = sanitizeUserInput(input.content)

        const message = await this.messageRepo.create({
            ticketId: input.ticketId,
            authorId: requestingUser.id,
            content: sanitizedContent,
            isInternal
        })

        // Emit real-time event
        // Internal messages are only sent to the ticket room
        // (agents and admins who have the ticket open)
        // Public messages also notify the entire org

        if (!isInternal) {
            this.realtimeService.emitToOrganization(ticket.organizationId, 'message:created', {
                ticketId: input.ticketId,
                message: {
                    id: message.id,
                    content: message.content,
                    authorId: message.authorId,
                    isInternal: false,
                    createdAt: message.createdAt
                }
            })
        } else {
            this.realtimeService.emitToTicket(input.ticketId, 'message:created:internal', {
                ticketId: input.ticketId,
                message: {
                    id: message.id,
                    content: message.content,
                    authorId: message.authorId,
                    isInternal: true,
                    createdAt: message.createdAt
                }
            })
        }
        return message
    }
}