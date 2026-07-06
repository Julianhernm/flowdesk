// src/infrastructure/database/repositories/PrismaTicketRepository.ts

import { Ticket } from '../../../../../generated/prisma/client'
import { prisma } from '../client'
import {
    ITicketRepository,
    FindAllFilters,
    CreateTicketData,
    UpdateTicketData,
} from "@domain/repositories/ITicketRepository"

export class PrismaTicketRepository implements ITicketRepository {
    async create(data: CreateTicketData): Promise<Ticket> {
        return prisma.ticket.create({ data })
    }
    async findById(id: string): Promise<Ticket | null> {
        return prisma.ticket.findUnique({ where: { id } })
    }

    async findAll(
        filters: FindAllFilters,
    ): Promise<{ tickets: Ticket[]; total: number }> {
        const { organizationId, status, priority, assignedToId, createdById, page, limit } =
            filters

        const where = {
            organizationId,
            ...(status && { status }),
            ...(priority && { priority }),
            ...(assignedToId && { assignedToId }),
            ...(createdById && { createdById }),
        }

        const [tickets, total] = await prisma.$transaction([
            prisma.ticket.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                skip: (page - 1) * limit,
                take: limit,
            }),
            prisma.ticket.count({ where }),
        ])

        return { tickets, total }
    }

    async update(id: string, data: UpdateTicketData): Promise<Ticket> {
        return prisma.ticket.update({ where: { id }, data })
    }
}
