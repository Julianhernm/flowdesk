import { CreateMessageUseCase } from '../../../src/application/messages/CreateMessage.usecase'
import { IMessageRepository } from '../../../src/domain/repositories/IMessageRepository'
import { ITicketRepository } from '../../../src/domain/repositories/ITicketRepository'
import { IRealtimeService } from '../../../src/application/shared/IRealtimeService'
import { RequestingUser } from '../../../src/domain/entities/RequestingUser'
import { NotFoundError, ValidationError, ForbiddenError } from '../../../src/shared/errors/AppError'
import { Ticket, Message } from '../../../generated/prisma/client'

function buildTicket(overrides: Partial<Ticket> = {}): Ticket {
  return {
    id: 'ticket-1', organizationId: 'org-1', createdById: 'customer-1',
    assignedToId: null, title: 'Test', description: 'Test',
    status: 'open', priority: 'medium', resolvedAt: null, closedAt: null,
    createdAt: new Date(), updatedAt: new Date(),
    ...overrides,
  }
}

function buildMessage(overrides: Partial<Message> = {}): Message {
  return {
    id: 'msg-1', ticketId: 'ticket-1', authorId: 'agent-1',
    content: 'Hello', isInternal: false,
    createdAt: new Date(), updatedAt: new Date(),
    ...overrides,
  }
}

describe('CreateMessageUseCase', () => {
  let messageRepo: jest.Mocked<IMessageRepository>
  let ticketRepo: jest.Mocked<ITicketRepository>
  let realtimeService: jest.Mocked<IRealtimeService>
  let useCase: CreateMessageUseCase

  const agent: RequestingUser = { id: 'agent-1', orgId: 'org-1', role: 'agent' }
  const customer: RequestingUser = { id: 'customer-1', orgId: 'org-1', role: 'customer' }

  beforeEach(() => {
    messageRepo = { create: jest.fn(), findByTicketId: jest.fn() }
    ticketRepo  = { create: jest.fn(), findById: jest.fn(), findAll: jest.fn(), update: jest.fn() }
    realtimeService = { emitToOrganization: jest.fn(), emitToTicket: jest.fn(), emitToUser: jest.fn() }

    useCase = new CreateMessageUseCase(messageRepo, ticketRepo, realtimeService)
  })

  it('creates a public message correctly', async () => {
    const ticket = buildTicket({ status: 'open' })
    ticketRepo.findById.mockResolvedValue(ticket)
    messageRepo.create.mockResolvedValue(buildMessage())

    const result = await useCase.execute(
      { ticketId: 'ticket-1', content: 'Hello there', isInternal: false }, agent,
    )

    expect(result.isInternal).toBe(false)
    expect(realtimeService.emitToOrganization).toHaveBeenCalled()
  })

  it('throws NotFoundError if the ticket does not exist', async () => {
    ticketRepo.findById.mockResolvedValue(null)

    await expect(
      useCase.execute({ ticketId: 'nonexistent', content: 'Hello', isInternal: false }, agent)
    ).rejects.toThrow(NotFoundError)
  })

  it('throws ValidationError if the ticket is closed', async () => {
    const ticket = buildTicket({ status: 'closed' })
    ticketRepo.findById.mockResolvedValue(ticket)

    await expect(
      useCase.execute({ ticketId: 'ticket-1', content: 'Hello', isInternal: false }, agent)
    ).rejects.toThrow(ValidationError)
  })

  it('throws ForbiddenError if a customer tries to create an internal message', async () => {
    const ticket = buildTicket({ status: 'open', createdById: 'customer-1' })
    ticketRepo.findById.mockResolvedValue(ticket)

    await expect(
      useCase.execute(
        { ticketId: 'ticket-1', content: 'Hello', isInternal: true }, customer,
      )
    ).rejects.toThrow(ForbiddenError)
  })

  it('throws NotFoundError if a customer tries to write in another customer’s ticket', async () => {
    const ticket = buildTicket({ status: 'open', createdById: 'OTHER-customer' })
    ticketRepo.findById.mockResolvedValue(ticket)

    await expect(
      useCase.execute({ ticketId: 'ticket-1', content: 'Hello', isInternal: false }, customer)
    ).rejects.toThrow(NotFoundError)
  })

  it('emits to emitToTicket (not to the org) when the message is internal', async () => {
    const ticket = buildTicket({ status: 'open' })
    ticketRepo.findById.mockResolvedValue(ticket)
    messageRepo.create.mockResolvedValue(buildMessage({ isInternal: true }))

    await useCase.execute(
      { ticketId: 'ticket-1', content: 'Internal note', isInternal: true }, agent,
    )

    expect(realtimeService.emitToTicket).toHaveBeenCalled()
    expect(realtimeService.emitToOrganization).not.toHaveBeenCalled()
  })
})
