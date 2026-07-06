import { GetTicketUseCase } from '../../../src/application/tickets/GetTicket.usecase'
import { ITicketRepository } from '../../../src/domain/repositories/ITicketRepository'
import { RequestingUser } from '../../../src/domain/entities/RequestingUser'
import { NotFoundError } from '../../../src/shared/errors/AppError'
import { Ticket } from '../../../generated/prisma/client'

function buildTicket(overrides: Partial<Ticket> = {}): Ticket {
  return {
    id: 'ticket-1', organizationId: 'org-1', createdById: 'customer-1',
    assignedToId: null, title: 'Test', description: 'Test',
    status: 'open', priority: 'medium', resolvedAt: null, closedAt: null,
    createdAt: new Date(), updatedAt: new Date(),
    ...overrides,
  }
}

describe('GetTicketUseCase', () => {
  let ticketRepo: jest.Mocked<ITicketRepository>
  let useCase: GetTicketUseCase

  beforeEach(() => {
    ticketRepo = { create: jest.fn(), findById: jest.fn(), findAll: jest.fn(), update: jest.fn() }
    useCase = new GetTicketUseCase(ticketRepo)
  })

  it('an agent can view any ticket in their organization', async () => {
    const agent: RequestingUser = { id: 'agent-1', orgId: 'org-1', role: 'agent' }
    const ticket = buildTicket({ createdById: 'customer-1' })
    ticketRepo.findById.mockResolvedValue(ticket)

    const result = await useCase.execute('ticket-1', agent)

    expect(result.id).toBe('ticket-1')
  })

  it('a customer can view their own ticket', async () => {
    const customer: RequestingUser = { id: 'customer-1', orgId: 'org-1', role: 'customer' }
    const ticket = buildTicket({ createdById: 'customer-1' })
    ticketRepo.findById.mockResolvedValue(ticket)

    const result = await useCase.execute('ticket-1', customer)

    expect(result.id).toBe('ticket-1')
  })

  it('throws NotFoundError if the ticket does not exist', async () => {
    ticketRepo.findById.mockResolvedValue(null)
    const agent: RequestingUser = { id: 'agent-1', orgId: 'org-1', role: 'agent' }

    await expect(useCase.execute('nonexistent', agent)).rejects.toThrow(NotFoundError)
  })

  it('throws NotFoundError if a customer tries to view another customer’s ticket', async () => {
    const customer: RequestingUser = { id: 'customer-1', orgId: 'org-1', role: 'customer' }
    const ticket = buildTicket({ createdById: 'OTHER-customer' })
    ticketRepo.findById.mockResolvedValue(ticket)

    await expect(useCase.execute('ticket-1', customer)).rejects.toThrow(NotFoundError)
  })

  it('throws NotFoundError if the ticket belongs to another organization', async () => {
    const agent: RequestingUser = { id: 'agent-1', orgId: 'org-1', role: 'agent' }
    const ticket = buildTicket({ organizationId: 'org-OTHER' })
    ticketRepo.findById.mockResolvedValue(ticket)

    await expect(useCase.execute('ticket-1', agent)).rejects.toThrow(NotFoundError)
  })
})
