import { StartTicketUseCase } from '../../../src/application/tickets/StartTicket.usecase'
import { ITicketRepository } from '../../../src/domain/repositories/ITicketRepository'
import { RequestingUser } from '../../../src/domain/entities/RequestingUser'
import { NotFoundError, ValidationError } from '../../../src/shared/errors/AppError'
import { Ticket } from '../../../generated/prisma/client'

function buildTicket(overrides: Partial<Ticket> = {}): Ticket {
  return {
    id: 'ticket-1', organizationId: 'org-1', createdById: 'customer-1',
    assignedToId: 'agent-1', title: 'Test', description: 'Test',
    status: 'assigned', priority: 'medium', resolvedAt: null, closedAt: null,
    createdAt: new Date(), updatedAt: new Date(),
    ...overrides,
  }
}

describe('StartTicketUseCase', () => {
  let ticketRepo: jest.Mocked<ITicketRepository>
  let useCase: StartTicketUseCase

  const agent: RequestingUser = { id: 'agent-1', orgId: 'org-1', role: 'agent' }

  beforeEach(() => {
    ticketRepo = { create: jest.fn(), findById: jest.fn(), findAll: jest.fn(), update: jest.fn() }
    useCase = new StartTicketUseCase(ticketRepo)
  })

  it('moves the ticket from assigned to in_progress', async () => {
    const ticket = buildTicket({ status: 'assigned' })
    ticketRepo.findById.mockResolvedValue(ticket)
    ticketRepo.update.mockResolvedValue({ ...ticket, status: 'in_progress' })

    const result = await useCase.execute('ticket-1', agent)

    expect(result.status).toBe('in_progress')
  })

  it('throws NotFoundError if the ticket does not exist', async () => {
    ticketRepo.findById.mockResolvedValue(null)

    await expect(useCase.execute('nonexistent', agent)).rejects.toThrow(NotFoundError)
  })

  it('throws ValidationError if the ticket is open (cannot start without assignment)', async () => {
    const ticket = buildTicket({ status: 'open' })
    ticketRepo.findById.mockResolvedValue(ticket)

    await expect(useCase.execute('ticket-1', agent)).rejects.toThrow(ValidationError)
  })

  it('throws NotFoundError if the ticket belongs to another organization', async () => {
    const ticket = buildTicket({ organizationId: 'org-OTHER' })
    ticketRepo.findById.mockResolvedValue(ticket)

    await expect(useCase.execute('ticket-1', agent)).rejects.toThrow(NotFoundError)
  })
})
