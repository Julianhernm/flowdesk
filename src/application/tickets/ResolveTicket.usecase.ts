import { Ticket } from '../../../generated/prisma/client'
import { ITicketRepository } from '@domain/repositories/ITicketRepository'
import { IUserRepository } from '@domain/repositories/IUserRepository'
import { RequestingUser } from '@domain/entities/RequestingUser'
import { TicketStatusVO } from '@domain/value-objects/TicketStatus'
import { NotFoundError } from '@shared/errors/AppError'
import { assertSameOrganization } from '@application/shared/assertSameOrganization'
import { IJobQueue } from '@application/shared/IJobQueue'
import { IRealtimeService } from '@application/shared/IRealtimeService'
import { IAuditLogService } from '@application/shared/IAuditLogService'
import { AudiActions } from '@domain/constants/AudiActions'

export class ResolveTicketUseCase {
  constructor(
    private readonly ticketRepo: ITicketRepository,
    private readonly userRepo: IUserRepository,
    private readonly jobQueue: IJobQueue,
    private readonly auditLog: IAuditLogService,
    private readonly realtimeService: IRealtimeService
  ) { }

  async execute(ticketId: string, requestingUser: RequestingUser): Promise<Ticket> {
    const ticket = await this.ticketRepo.findById(ticketId)
    if (!ticket) throw new NotFoundError('Ticket')
    assertSameOrganization(ticket.organizationId, requestingUser)

    const previousStatus = ticket.status
    const newStatus = TicketStatusVO.from(ticket.status).transitionTo('resolved')

    const updated = await this.ticketRepo.update(ticketId, {
      status: newStatus.getValue(),
      resolvedAt: new Date()
    })

    // Audit log
    await this.auditLog.log({
      ticketId: ticket.id,
      actorId: requestingUser.id,
      action: AudiActions.TICKET_RESOLVED,
      previousValue: { status: previousStatus },
      newValue: { status: 'resolved', resolvedAt: updated.resolvedAt }
    })

    // Search for the customer to send them the email
    const customer = await this.userRepo.findById(ticket.createdById)
    if (customer) {
      await this.jobQueue.enqueue({
        type: 'ticket.resolved',
        data: {
          ticketId: ticket.id,
          ticketTitle: ticket.title,
          customerEmail: customer.email,
          customerName: customer.name,
          resolvedAt: new Date().toISOString(),
        }
      })
    }

    // Events in real-time
    this.realtimeService.emitToTicket(ticketId, 'ticket:status_changed', {
      ticketId,
      status: 'resolved',
      resolvedAt: new Date().toISOString()
    })
    return updated;
  }
}