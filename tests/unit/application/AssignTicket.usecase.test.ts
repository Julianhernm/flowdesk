import { AssignTicketUseCase } from '../../../src/application/tickets/AssignTicket.usecase'
import { ITicketRepository } from '../../../src/domain/repositories/ITicketRepository'
import { IUserRepository } from '../../../src/domain/repositories/IUserRepository'
import { IJobQueue } from '../../../src/application/shared/IJobQueue'
import { IAuditLogService } from '../../../src/application/shared/IAuditLogService'
import { NotFoundError, ValidationError } from '../../../src/shared/errors/AppError'
import { RequestingUser } from '../../../src/domain/entities/RequestingUser'
import { Ticket, User } from '../../../generated/prisma/client'

function buildTicket(overrides: Partial<Ticket> = {}): Ticket {
  return {
    id: 'ticket-1',
    organizationId: 'org-1',
    createdById: 'customer-1',
    assignedToId: null,
    title: 'Test ticket',
    description: 'Test description',
    status: 'open',
    priority: 'medium',
    resolvedAt: null,
    closedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  }
}

function buildUser(overrides: Partial<User> = {}): User {
  return {
    id: 'agent-1',
    organizationId: 'org-1',
    email: 'agent@test.com',
    passwordHash: 'hash',
    name: 'Test Agent',
    role: 'agent',
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  }
}

describe('AssignTicketUseCase', () => {
  let ticketRepo: jest.Mocked<ITicketRepository>
  let userRepo: jest.Mocked<IUserRepository>
  let jobQueue: jest.Mocked<IJobQueue>
  let auditLog: jest.Mocked<IAuditLogService>
  let useCase: AssignTicketUseCase

  const admin: RequestingUser = { id: 'admin-1', orgId: 'org-1', role: 'admin' }

  beforeEach(() => {
    ticketRepo = { create: jest.fn(), findById: jest.fn(), findAll: jest.fn(), update: jest.fn() }
    userRepo   = { findByEmail: jest.fn(), findById: jest.fn() }
    jobQueue   = { enqueue: jest.fn() }
    auditLog   = { log: jest.fn() }

    useCase = new AssignTicketUseCase(ticketRepo, userRepo, jobQueue, auditLog)
  })

  it('assigns a ticket correctly to a valid agent', async () => {
    const ticket = buildTicket({ status: 'open' })
    const agent = buildUser({ role: 'agent' })

    ticketRepo.findById.mockResolvedValue(ticket)
    userRepo.findById.mockResolvedValue(agent)
    ticketRepo.update.mockResolvedValue({ ...ticket, status: 'assigned', assignedToId: agent.id })

    const result = await useCase.execute({ ticketId: 'ticket-1', agentId: 'agent-1' }, admin)

    expect(result.status).toBe('assigned')
    expect(ticketRepo.update).toHaveBeenCalledWith('ticket-1', expect.objectContaining({
      assignedToId: 'agent-1',
      status: 'assigned',
    }))
  })

  it('throws NotFoundError if the ticket does not exist', async () => {
    ticketRepo.findById.mockResolvedValue(null)

    await expect(
      useCase.execute({ ticketId: 'nonexistent', agentId: 'agent-1' }, admin)
    ).rejects.toThrow(NotFoundError)
  })

  it('throws NotFoundError if the ticket belongs to another organization', async () => {
    const ticket = buildTicket({ organizationId: 'org-OTHER' })
    ticketRepo.findById.mockResolvedValue(ticket)

    await expect(
      useCase.execute({ ticketId: 'ticket-1', agentId: 'agent-1' }, admin)
    ).rejects.toThrow(NotFoundError)
  })

  it('throws NotFoundError if the agent does not exist', async () => {
    const ticket = buildTicket()
    ticketRepo.findById.mockResolvedValue(ticket)
    userRepo.findById.mockResolvedValue(null)

    await expect(
      useCase.execute({ ticketId: 'ticket-1', agentId: 'nonexistent' }, admin)
    ).rejects.toThrow(NotFoundError)
  })

  it('throws NotFoundError if the agent belongs to another organization', async () => {
    const ticket = buildTicket()
    const agent = buildUser({ organizationId: 'org-OTHER' })
    ticketRepo.findById.mockResolvedValue(ticket)
    userRepo.findById.mockResolvedValue(agent)

    await expect(
      useCase.execute({ ticketId: 'ticket-1', agentId: 'agent-1' }, admin)
    ).rejects.toThrow(NotFoundError)
  })

  it('throws ValidationError if trying to assign to a customer', async () => {
    const ticket = buildTicket()
    const customer = buildUser({ role: 'customer' })
    ticketRepo.findById.mockResolvedValue(ticket)
    userRepo.findById.mockResolvedValue(customer)

    await expect(
      useCase.execute({ ticketId: 'ticket-1', agentId: 'agent-1' }, admin)
    ).rejects.toThrow(ValidationError)
  })

  it('throws ValidationError if the ticket is already closed', async () => {
    const ticket = buildTicket({ status: 'closed' })
    const agent = buildUser({ role: 'agent' })
    ticketRepo.findById.mockResolvedValue(ticket)
    userRepo.findById.mockResolvedValue(agent)

    await expect(
      useCase.execute({ ticketId: 'ticket-1', agentId: 'agent-1' }, admin)
    ).rejects.toThrow(ValidationError)
  })

  it('logs the audit entry when assigning', async () => {
    const ticket = buildTicket({ status: 'open' })
    const agent = buildUser({ role: 'agent' })
    ticketRepo.findById.mockResolvedValue(ticket)
    userRepo.findById.mockResolvedValue(agent)
    ticketRepo.update.mockResolvedValue({ ...ticket, status: 'assigned', assignedToId: agent.id })

    await useCase.execute({ ticketId: 'ticket-1', agentId: 'agent-1' }, admin)

    expect(auditLog.log).toHaveBeenCalledWith(expect.objectContaining({
      action: 'ticket.assigned',
    }))
  })

  it('enqueues the notification job for the agent', async () => {
    const ticket = buildTicket({ status: 'open' })
    const agent = buildUser({ role: 'agent' })
    ticketRepo.findById.mockResolvedValue(ticket)
    userRepo.findById.mockResolvedValue(agent)
    ticketRepo.update.mockResolvedValue({ ...ticket, status: 'assigned', assignedToId: agent.id })

    await useCase.execute({ ticketId: 'ticket-1', agentId: 'agent-1' }, admin)

    expect(jobQueue.enqueue).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'ticket.assigned' })
    )
  })
})
