import { FastifyInstance } from "fastify";
import { z } from "zod";
import { authenticate } from "@presentation/middlewares/authenticate";
import { PrismaMessageRepository } from "@infrastructure/database/prisma/repositories/PrismaMessageRepository";
import { PrismaTicketRepository } from "@infrastructure/database/prisma/repositories/PrismaTicketRepository";
import { CreateMessageUseCase } from "@application/messages/CreateMessage.usecase";
import { ListMessagesUseCase } from "@application/messages/ListMessages.usecase";
import { IRealtimeService } from "@application/shared/IRealtimeService";


const createMessageSchema = z.object({
    content: z.string().min(1).max(10000),
    isInternal: z.boolean().optional().default(false)
})

export async function messageRoutes(
    app: FastifyInstance,
    options: { realtimeService: IRealtimeService }
): Promise<void> {
    const messageRepo = new PrismaMessageRepository();
    const ticketRepo = new PrismaTicketRepository();

    const createUseCase = new CreateMessageUseCase(
        messageRepo,
        ticketRepo,
        options.realtimeService
    )
    const listUseCase = new ListMessagesUseCase(messageRepo, ticketRepo)

    // GET /api/v1/tickets/:ticketId/messages
    app.get('/:ticketId/messages', {
        preHandler: [authenticate],
        schema: {
            tags: ['Messages'],
            summary: 'Create a messages',
            security: [{ bearerAuth: [] }],
            params: {
                type: 'object',
                required: ['ticketId'],
                properties: {
                    ticketId: { type: 'string' }
                },
            },
            response: {
                200: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean' },
                        data: {
                            type: 'array',
                            items: {
                                type: 'object',
                                properties: {
                                    id: { type: 'string' },
                                    ticketId: { type: 'string' },
                                    authorId: { type: 'string' },
                                    content: { type: 'string' },
                                    isInternal: { type: 'boolean' },
                                    createdAt: { type: 'string', format: 'date-time' },
                                    updatedAt: { type: 'string', format: 'date-time' },
                                    attachments: {
                                        type: 'array',
                                        items: {
                                        }
                                    },
                                    author: {
                                        type: 'object',
                                        properties: {
                                            id: { type: 'string' },
                                            role: { type: 'string' },
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }, async (request, reply) => {
        const { ticketId } = request.params as { ticketId: string }
        const messages = await listUseCase.execute(ticketId, request.user)
        return reply.status(200).send({ success: true, data: messages })
    })

    // POST /api/v1/tickets/:ticketId/messages
    app.post('/:ticketId/messages', {
        preHandler: [authenticate],
        schema: {
            tags: ['Messages'],
            summary: 'Create a message',
            security: [{ bearerAuth: [] }],
            params: {
                type: 'object',
                required: ['ticketId'],
                properties: {
                    ticketId: { type: 'string' }
                },
            },
            body: {
                type: 'object',
                required: ['content'],
                properties: {
                    content: { type: 'string', minLength: 1 },
                    isInternal: { type: 'boolean' }
                },
            },
            response: {
                201: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean' },
                        data: {
                            type: 'object',
                            properties: {
                                id: { type: 'string' },
                                ticketId: { type: 'string' },
                                authorId: { type: 'string' },
                                content: { type: 'string' },
                                isInternal: { type: 'boolean' },
                                createdAt: { type: 'string', format: 'date-time' },
                                updatedAt: { type: 'string', format: 'date-time' },
                            }
                        }
                    }
                }
            }
        }
    }, async (request, reply) => {
        const { ticketId } = request.params as { ticketId: string }
        const body = createMessageSchema.parse(request.body)
        const message = await createUseCase.execute(
            { ticketId, ...body },
            request.user
        )
        return reply.status(201).send({ success: true, data: message })
    })
}