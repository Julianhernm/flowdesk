import { Message } from "../../../../../generated/prisma/client";
import { prisma } from "../client";
import { IMessageRepository, CreateMessageData } from "@domain/repositories/IMessageRepository";

export class PrismaMessageRepository implements IMessageRepository {
    async create(data: CreateMessageData): Promise<Message> {
        return prisma.message.create({ data })
    };
    async findByTicketId(ticketId: string, includeInternal: boolean): Promise<Message[]> {
        return prisma.message.findMany({
            where: {
                ticketId,
                ...(!includeInternal && { isInternal: false })
            },
            orderBy: { createdAt: 'asc' },
            include: {
                author: {
                    select: { id: true, name: true, role: true }
                },
                attachments: true
            }
        })
    }
}