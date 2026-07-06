import { ResolveTicketUseCase } from '../../../src/application/tickets/ResolveTicket.usecase'
import { ITicketRepository } from '../../../src/domain/repositories/ITicketRepository'
import { IUserRepository } from '../../../src/domain/repositories/IUserRepository'
import { IJobQueue } from '../../../src/application/shared/IJobQueue'
import { IAuditLogService } from '../../../src/application/shared/IAuditLogService'
import { IRealtimeService } from '../../../src/application/shared/IRealtimeService'
import { NotFoundError, ValidationError } from '../../../src/shared/errors/AppError'
import { RequestingUser } from '../../../src/domain/entities/RequestingUser'
import { Ticket } from '../../../generated/prisma/client'

// Helper to build a fake ticket with default values
function buildTicket(overrides: Partial<Ticket> = {}): Ticket {
  return {
    id: 'ticket-1',
    organizationId: 'org-1',
    createdById: 'customer-1',
    assignedToId: 'agent-1',
    title: 'Test ticket',
    description: 'Test description',
    status: 'in_progress',
    priority: 'medium',
    resolvedAt: null,
    closedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  }
}

describe('ResolveTicketUseCase', () => {
  // Mocks for ALL dependencies — none touch real infrastructure
  let ticketRepo: jest.Mocked<ITicketRepository>
  let userRepo: jest.Mocked<IUserRepository>
  let jobQueue: jest.Mocked<IJobQueue>
  let auditLog: jest.Mocked<IAuditLogService>
  let realtimeService: jest.Mocked<IRealtimeService>
  let useCase: ResolveTicketUseCase

  const requestingUser: RequestingUser = {
    id: 'agent-1',
    orgId: 'org-1',
    role: 'agent',
  }

  beforeEach(() => {
    ticketRepo = {
      create:   jest.fn(),
      findById: jest.fn(),
      findAll:  jest.fn(),
      update:   jest.fn(),
    }
    userRepo = {
      findByEmail: jest.fn(),
      findById:    jest.fn(),
    }
    jobQueue = { enqueue: jest.fn() }
    auditLog = { log: jest.fn() }
    realtimeService = {
      emitToOrganization: jest.fn(),
      emitToTicket:        jest.fn(),
      emitToUser:          jest.fn(),
    }

    useCase = new ResolveTicketUseCase(
      ticketRepo, userRepo, jobQueue, auditLog, realtimeService,
    )
  })

  it('resolves a ticket in in_progress correctly', async () => {
    const ticket = buildTicket({ status: 'in_progress' })
    ticketRepo.findById.mockResolvedValue(ticket)
    ticketRepo.update.mockResolvedValue({ ...ticket, status: 'resolved', resolvedAt: new Date() })
    userRepo.findById.mockResolvedValue({
      id: 'customer-1',
      organizationId: 'org-1',
      email: 'customer@acme.com',
      name: 'Carol',
      passwordHash: 'x',
      role: 'customer',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    })

    const result = await useCase.execute('ticket-1', requestingUser)

    expect(result.status).toBe('resolved')
    expect(ticketRepo.update).toHaveBeenCalledWith('ticket-1', expect.objectContaining({
      status: 'resolved',
    }))
  })

  it('throws NotFoundError if the ticket does not exist', async () => {
    ticketRepo.findById.mockResolvedValue(null)

    await expect(useCase.execute('nonexistent-ticket', requestingUser))
      .rejects.toThrow(NotFoundError)
  })

  it('throws ValidationError if the ticket is open (cannot resolve directly)', async () => {
    const ticket = buildTicket({ status: 'open' })
    ticketRepo.findById.mockResolvedValue(ticket)

    await expect(useCase.execute('ticket-1', requestingUser))
      .rejects.toThrow(ValidationError)
  })

  it('throws NotFoundError if the ticket belongs to another organization', async () => {
    const ticket = buildTicket({ organizationId: 'org-DIFFERENT' })
    ticketRepo.findById.mockResolvedValue(ticket)

    await expect(useCase.execute('ticket-1', requestingUser))
      .rejects.toThrow(NotFoundError)
  })

  it('enqueues an email job when resolving', async () => {
    const ticket = buildTicket({ status: 'in_progress' })
    ticketRepo.findById.mockResolvedValue(ticket)
    ticketRepo.update.mockResolvedValue({ ...ticket, status: 'resolved' })
    userRepo.findById.mockResolvedValue({
      id: 'customer-1', organizationId: 'org-1', email: 'customer@acme.com',
      name: 'Carol', passwordHash: 'x', role: 'customer', isActive: true,
      createdAt: new Date(), updatedAt: new Date(),
    })

    await useCase.execute('ticket-1', requestingUser)

    expect(jobQueue.enqueue).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'ticket.resolved' })
    )
  })

  it('emits the WebSocket event when resolving', async () => {
    const ticket = buildTicket({ status: 'in_progress' })
    ticketRepo.findById.mockResolvedValue(ticket)
    ticketRepo.update.mockResolvedValue({ ...ticket, status: 'resolved' })
    userRepo.findById.mockResolvedValue(null) // no customer, should not break

    await useCase.execute('ticket-1', requestingUser)

    expect(realtimeService.emitToTicket).toHaveBeenCalledWith(
      'ticket-1',
      'ticket:status_changed',
      expect.objectContaining({ status: 'resolved' })
    )
  })
})
