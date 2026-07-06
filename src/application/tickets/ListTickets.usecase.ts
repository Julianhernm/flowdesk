import { Ticket, TicketStatus, TicketPriority } from '../../../generated/prisma/client'
import { ITicketRepository } from '@domain/repositories/ITicketRepository'
import { RequestingUser } from '@domain/entities/RequestingUser'

interface ListTicketsInput {
  status: TicketStatus
  priority: TicketPriority
  page?: number
  limit?: number
}

interface ListTicketsOutput {
  tickets: Ticket[]
  total: number
  page: number
  totalPages: number
}

export class ListTicketsUseCase {
  constructor(private readonly ticketRepo: ITicketRepository) {}

  async execute(
    input: ListTicketsInput,
    requestingUser: RequestingUser,
  ): Promise<ListTicketsOutput> {
    const page = input.page ?? 1
    const limit = Math.min(input.limit ?? 20, 100) // máximo 100 por página

    const filterss = {
      organizationId: requestingUser.orgId,
      status: input.status,
      priority: input.priority,
      page,
      limit,
      // customers solo ven sus propios tickets
      ...(requestingUser.role === 'customer' && {
        createdById: requestingUser.id,
      }),
    }

    const { tickets, total } = await this.ticketRepo.findAll(filterss)

    return {
      tickets,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    }
  }
}