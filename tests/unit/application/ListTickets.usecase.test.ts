import { ListTicketsUseCase } from '../../../src/application/tickets/ListTickets.usecase'
import { ITicketRepository } from '../../../src/domain/repositories/ITicketRepository'
import { RequestingUser } from '../../../src/domain/entities/RequestingUser'
import { Ticket } from '../../../generated/prisma/client'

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

describe('ListTicketsUseCase', () => {
  let ticketRepo: jest.Mocked<ITicketRepository>
  let useCase: ListTicketsUseCase

  beforeEach(() => {
    ticketRepo = { create: jest.fn(), findById: jest.fn(), findAll: jest.fn(), update: jest.fn() }
    useCase = new ListTicketsUseCase(ticketRepo)
  })

  it('lists tickets with default pagination', async () => {
    const admin: RequestingUser = { id: 'admin-1', orgId: 'org-1', role: 'admin' }
    ticketRepo.findAll.mockResolvedValue({ tickets: [buildTicket()], total: 1 })

    const result = await useCase.execute({priority: 'high', status: 'open'}, admin)

    expect(result.page).toBe(1)
    expect(result.totalPages).toBe(1)
    expect(ticketRepo.findAll).toHaveBeenCalledWith(
      expect.objectContaining({ organizationId: 'org-1', page: 1, limit: 20 })
    )
  })

  it('a customer only sees their own tickets (filters by createdById)', async () => {
    const customer: RequestingUser = { id: 'customer-1', orgId: 'org-1', role: 'customer' }
    ticketRepo.findAll.mockResolvedValue({ tickets: [], total: 0 })

    await useCase.execute({priority: 'high', status: 'open'}, customer)

    expect(ticketRepo.findAll).toHaveBeenCalledWith(
      expect.objectContaining({ createdById: 'customer-1' })
    )
  })

  it('an agent does NOT filter by createdById (sees all org tickets)', async () => {
    const agent: RequestingUser = { id: 'agent-1', orgId: 'org-1', role: 'agent' }
    ticketRepo.findAll.mockResolvedValue({ tickets: [], total: 0 })

    await useCase.execute({priority: 'high', status: 'open', limit: 20}, agent)

    expect(ticketRepo.findAll).toHaveBeenCalledTimes(1)
    const callArgs = ticketRepo.findAll.mock.calls[0]?.[0]
    expect(callArgs).not.toHaveProperty('createdById')
  })

  it('respects the maximum limit of 100 even if more is requested', async () => {
    const admin: RequestingUser = { id: 'admin-1', orgId: 'org-1', role: 'admin' }
    ticketRepo.findAll.mockResolvedValue({ tickets: [], total: 0 })

    await useCase.execute({ priority: 'high', status: 'open', limit: 500}, admin)

    expect(ticketRepo.findAll).toHaveBeenCalledWith(
      expect.objectContaining({ limit: 100 })
    )
  })

  it('calculates totalPages correctly', async () => {
    const admin: RequestingUser = { id: 'admin-1', orgId: 'org-1', role: 'admin' }
    ticketRepo.findAll.mockResolvedValue({ tickets: [], total: 45 })

    const result = await useCase.execute({limit: 20, page: 1, priority: 'low', status: 'open' }, admin)

    expect(result.totalPages).toBe(3) // Math.ceil(45/20) = 3
  })

  it('filters by status and priority when provided', async () => {
    const admin: RequestingUser = { id: 'admin-1', orgId: 'org-1', role: 'admin' }
    ticketRepo.findAll.mockResolvedValue({ tickets: [], total: 0 })

    await useCase.execute({ status: 'open', priority: 'high'}, admin)

    expect(ticketRepo.findAll).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'open', priority: 'high'})
    )
  })
})
