import { CloseTicketUseCase } from '../../../src/application/tickets/CloseTicket.usecase'
import { ITicketRepository } from '../../../src/domain/repositories/ITicketRepository'
import { RequestingUser } from '../../../src/domain/entities/RequestingUser'
import { NotFoundError, ValidationError } from '../../../src/shared/errors/AppError'
import { Ticket } from '../../../generated/prisma/client'

function buildTicket(overrides: Partial<Ticket> = {}): Ticket {
  return {
    id: 'ticket-1', organizationId: 'org-1', createdById: 'customer-1',
    assignedToId: 'agent-1', title: 'Test', description: 'Test',
    status: 'resolved', priority: 'medium', resolvedAt: new Date(), closedAt: null,
    createdAt: new Date(), updatedAt: new Date(),
    ...overrides,
  }
}

describe('CloseTicketUseCase', () => {
  let ticketRepo: jest.Mocked<ITicketRepository>
  let useCase: CloseTicketUseCase

  const agent: RequestingUser = { id: 'agent-1', orgId: 'org-1', role: 'agent' }

  beforeEach(() => {
    ticketRepo = { create: jest.fn(), findById: jest.fn(), findAll: jest.fn(), update: jest.fn() }
    useCase = new CloseTicketUseCase(ticketRepo)
  })

  it('closes a resolved ticket correctly', async () => {
    const ticket = buildTicket({ status: 'resolved' })
    ticketRepo.findById.mockResolvedValue(ticket)
    ticketRepo.update.mockResolvedValue({ ...ticket, status: 'closed', closedAt: new Date() })

    const result = await useCase.execute('ticket-1', agent)

    expect(result.status).toBe('closed')
  })

  it('throws ValidationError if the ticket is not resolved (e.g. open)', async () => {
    const ticket = buildTicket({ status: 'open' })
    ticketRepo.findById.mockResolvedValue(ticket)

    await expect(useCase.execute('ticket-1', agent)).rejects.toThrow(ValidationError)
  })

  it('throws NotFoundError if the ticket does not exist', async () => {
    ticketRepo.findById.mockResolvedValue(null)

    await expect(useCase.execute('nonexistent', agent)).rejects.toThrow(NotFoundError)
  })
})
