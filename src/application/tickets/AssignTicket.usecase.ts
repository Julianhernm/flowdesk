import { Ticket } from "../../../generated/prisma/client";
import { ITicketRepository } from "@domain/repositories/ITicketRepository";
import { IUserRepository } from "@domain/repositories/IUserRepository";
import { RequestingUser } from "@domain/entities/RequestingUser";
import { TicketStatusVO } from "@domain/value-objects/TicketStatus";
import { NotFoundError, ValidationError } from "@shared/errors/AppError";
import { assertSameOrganization } from "@application/shared/assertSameOrganization";
import { IJobQueue } from "@application/shared/IJobQueue";
import { IAuditLogService } from "@application/shared/IAuditLogService";
import { AudiActions } from "@domain/constants/AudiActions";

interface AssignTicketInput {
    ticketId: string
    agentId: string
}

export class AssignTicketUseCase {
    constructor(
        private readonly ticketRepo: ITicketRepository,
        private readonly userRepo: IUserRepository,
        private readonly jobQueue: IJobQueue,
        private readonly auditLog: IAuditLogService
    ) { }

    async execute(
        input: AssignTicketInput,
        requestingUser: RequestingUser
    ): Promise<Ticket> {
        const ticket = await this.ticketRepo.findById(input.ticketId)
        if (!ticket) throw new NotFoundError('Ticket');
        assertSameOrganization(ticket.organizationId, requestingUser)

        const agent = await this.userRepo.findById(input.agentId)
        if (!agent || agent.organizationId !== requestingUser.orgId) {
            throw new NotFoundError('Agent')
        }

        if (agent.role === 'customer') {
            throw new ValidationError('Cannot assign ticket to a customer')
        };

        const previousStatus = ticket.status
        const previousAssignedTo = ticket.assignedToId

        const currentStatus = TicketStatusVO.from(ticket.status)
        const newStatus = currentStatus.transitionTo('assigned')
        const updated = await this.ticketRepo.update(input.ticketId, {
            assignedToId: input.agentId,
            status: newStatus.getValue()
        })

        // Audit log
        await this.auditLog.log({
            ticketId: ticket.id,
            actorId: requestingUser.id,
            action: AudiActions.TICKET_ASSIGNED,
            previousValue: { status: previousStatus, assignedToId: previousAssignedTo },
            newValue: { status: 'assigned', assignedToId: input.agentId }
        })

        await this.jobQueue.enqueue({
            type: 'ticket.assigned',
            data: {
                ticketId:       ticket.id,
                ticketTitle:    ticket.title,
                agentEmail:     agent.email,
                agentName:      agent.name
            }
        })

        return updated
    }
}