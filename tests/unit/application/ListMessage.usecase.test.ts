import { ListMessagesUseCase } from '../../../src/application/messages/ListMessages.usecase'
import { IMessageRepository } from '../../../src/domain/repositories/IMessageRepository'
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

describe('ListMessagesUseCase', () => {
  let messageRepo: jest.Mocked<IMessageRepository>
  let ticketRepo: jest.Mocked<ITicketRepository>
  let useCase: ListMessagesUseCase

  beforeEach(() => {
    messageRepo = { create: jest.fn(), findByTicketId: jest.fn() }
    ticketRepo  = { create: jest.fn(), findById: jest.fn(), findAll: jest.fn(), update: jest.fn() }
    useCase = new ListMessagesUseCase(messageRepo, ticketRepo)
  })

  it('an agent receives messages with includeInternal=true', async () => {
    const agent: RequestingUser = { id: 'agent-1', orgId: 'org-1', role: 'agent' }
    ticketRepo.findById.mockResolvedValue(buildTicket())
    messageRepo.findByTicketId.mockResolvedValue([])

    await useCase.execute('ticket-1', agent)

    expect(messageRepo.findByTicketId).toHaveBeenCalledWith('ticket-1', true)
  })

  it('a customer receives messages with includeInternal=false', async () => {
    const customer: RequestingUser = { id: 'customer-1', orgId: 'org-1', role: 'customer' }
    ticketRepo.findById.mockResolvedValue(buildTicket({ createdById: 'customer-1' }))
    messageRepo.findByTicketId.mockResolvedValue([])

    await useCase.execute('ticket-1', customer)

    expect(messageRepo.findByTicketId).toHaveBeenCalledWith('ticket-1', false)
  })

  it('throws NotFoundError if the ticket does not exist', async () => {
    ticketRepo.findById.mockResolvedValue(null)
    const agent: RequestingUser = { id: 'agent-1', orgId: 'org-1', role: 'agent' }

    await expect(useCase.execute('nonexistent', agent)).rejects.toThrow(NotFoundError)
  })

  it('throws NotFoundError if a customer tries to view messages from another customer’s ticket', async () => {
    const customer: RequestingUser = { id: 'customer-1', orgId: 'org-1', role: 'customer' }
    ticketRepo.findById.mockResolvedValue(buildTicket({ createdById: 'OTHER-customer' }))

    await expect(useCase.execute('ticket-1', customer)).rejects.toThrow(NotFoundError)
  })

  it('throws NotFoundError if the ticket belongs to another organization', async () => {
    const agent: RequestingUser = { id: 'agent-1', orgId: 'org-1', role: 'agent' }
    ticketRepo.findById.mockResolvedValue(buildTicket({ organizationId: 'org-OTHER' }))

    await expect(useCase.execute('ticket-1', agent)).rejects.toThrow(NotFoundError)
  })
})
