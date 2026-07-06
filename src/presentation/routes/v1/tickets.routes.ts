// src/presentation/routes/v1/tickets.routes.ts

import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { authenticate } from '@presentation/middlewares/authenticate'
import { authorize } from '@presentation/middlewares/authorize'
import { PrismaTicketRepository } from '@infrastructure/database/prisma/repositories/PrismaTicketRepository'
import { PrismaUserRepository } from '@infrastructure/database/prisma/repositories/PrismaUserRepository'
import { CreateTicketUseCase } from '@application/tickets/CreateTicket.usecase'
import { ListTicketsUseCase } from '@application/tickets/ListTickets.usecase'
import { GetTicketUseCase } from '@application/tickets/GetTicket.usecase'
import { AssignTicketUseCase } from '@application/tickets/AssignTicket.usecase'
import { ResolveTicketUseCase } from '@application/tickets/ResolveTicket.usecase'
import { StartTicketUseCase } from '@application/tickets/StartTicket.usecase'
import { CloseTicketUseCase } from '@application/tickets/CloseTicket.usecase'
import { BullMQJobQueue } from '@infrastructure/queue/BullMQJobQueue'
import { PrismaAuditLogService } from '@infrastructure/database/prisma/PrismaAuditLogService'
import { IRealtimeService } from '@application/shared/IRealtimeService'
import { prisma } from '@infrastructure/database/prisma/client'

const createTicketSchema = z.object({
    title: z.string().min(5).max(200),
    description: z.string().min(10),
    priority: z.enum(['low', 'medium', 'high', 'urgent']),
})

const assignTicketSchema = z.object({
    agentId: z.string().uuid(),
})

const listQuerySchema = z.object({
    status: z.enum(['open', 'assigned', 'in_progress', 'resolved', 'closed', 'escalated']),
    priority: z.enum(['low', 'medium', 'high', 'urgent']),
    page: z.string().optional().transform(v => v ? parseInt(v, 10) : 1),
    limit: z.string().optional().transform(v => v ? parseInt(v, 10) : 20),
})

export async function ticketRoutes(
    app: FastifyInstance,
    options: { realtimeService: IRealtimeService }
): Promise<void> {
    const ticketRepo = new PrismaTicketRepository()
    const userRepo = new PrismaUserRepository()
    const jobQueue = new BullMQJobQueue()
    const auditLog = new PrismaAuditLogService()
    const realtime = options.realtimeService

    const createUseCase = new CreateTicketUseCase(ticketRepo, jobQueue, auditLog)
    const listUseCase = new ListTicketsUseCase(ticketRepo)
    const getUseCase = new GetTicketUseCase(ticketRepo)
    const assignUseCase = new AssignTicketUseCase(ticketRepo, userRepo, jobQueue, auditLog)
    const resolveUseCase = new ResolveTicketUseCase(ticketRepo, userRepo, jobQueue, auditLog, realtime)
    const startUseCase = new StartTicketUseCase(ticketRepo)
    const closeUseCase = new CloseTicketUseCase(ticketRepo)


    // POST /api/v1/tickets — any authenticated user
    app.post('/', {
        preHandler: [authenticate],
        schema: {
            tags: ['Tickets'],
            summary: 'Create a new ticket',
            security: [{ bearerAuth: [] }],
            body: {
                type: 'object',
                required: ['title', 'description'],
                properties: {
                    title: { type: 'string', minLength: 5, maxLength: 200 },
                    description: { type: 'string', minLength: 10 },
                    priority: { type: 'string', enum: ['low', 'medium', 'high', 'urgent'] },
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
                                organizationId: { type: 'string' },
                                createdById: { type: 'string' },
                                assignedToId: { type: 'string' },
                                title: { type: 'string' },
                                description: { type: 'string' },
                                status: { type: 'string' },
                                priority: { type: 'string' },
                                resolvedAt: { type: 'string', format: 'date-time' },
                                closedAt: { type: 'string', format: 'date-time' },
                                createdAt: { type: 'string', format: 'date-time' },
                                updatedAt: { type: 'string', format: 'date-time' }
                            },
                        },
                    },
                },
            },
        }
    },
        async (request, reply) => {
            const body = createTicketSchema.parse(request.body)
            const ticket = await createUseCase.execute(body, request.user)
            console.log(ticket)
            return reply.status(201).send({ success: true, data: ticket, hello: "hsdfj" })
        })

    // GET /api/v1/tickets — customers only see their own, agent/admin see everything
    app.get('/', {
        preHandler: [authenticate],
        schema: {
            tags: ['Tickets'],
            summary: 'List all tickets',
            security: [{ bearerAuth: [] }],
            querystring: {
                type: 'object',
                properties: {
                    status: { type: 'string' },
                    priority: { type: 'string' },
                    limit: { type: 'string' }
                }
            },
            required: ['term'],
            response: {
                200: {
                    type: 'object',
                    properties: {
                        data: {
                            properties: {
                                tickets: {
                                    type: 'array',
                                    items: {
                                        type: 'object',
                                        properties: {
                                            id: { type: 'string' },
                                            organizationId: { type: 'string' },
                                            createdById: { type: 'string' },
                                            assignedToId: { type: 'string' },
                                            title: { type: 'string' },
                                            description: { type: 'string' },
                                            status: { type: 'string' },
                                            priority: { type: 'string' },
                                            resolvedAt: { type: 'string', format: 'date-time' },
                                            closedAt: { type: 'string', format: 'date-time' },
                                            createdAt: { type: 'string', format: 'date-time' },
                                            updatedAt: { type: 'string', format: 'date-time' }
                                        },
                                    }
                                },
                                total: { type: 'number' },
                                page: { type: 'number' },
                                totalPages: { type: 'number' }
                            }
                        },
                    },
                },
            },
        },
    }, async (request, reply) => {
        console.log(request.query)
        const query = listQuerySchema.parse(request.query)
        const result = await listUseCase.execute(query, request.user)
        console.log(result)
        console.log(typeof result)
        return reply.status(200).send({ success: true, data: result, hola: "hola" })
    })

    // GET /api/v1/tickets/:id
    app.get('/:id', {
        preHandler: [authenticate],
        schema: {
            tags: ['Tickets'],
            summary: 'Get a ticket by ID',
            security: [{ bearerAuth: [] }],
            params: {
                type: 'object',
                required: ['id'],
                properties: {
                    id: { type: 'string' },
                },
            },
            response: {
                200: {
                    type: 'object',
                    properties: {
                        data: {
                            type: 'object',
                            properties: {
                                id: { type: 'string' },
                                organizationId: { type: 'string' },
                                createdById: { type: 'string' },
                                assignedToId: { type: 'string' },
                                title: { type: 'string' },
                                description: { type: 'string' },
                                status: { type: 'string' },
                                priority: { type: 'string' },
                                resolvedAt: { type: 'string', format: 'date-time' },
                                closedAt: { type: 'string', format: 'date-time' },
                                createdAt: { type: 'string', format: 'date-time' },
                                updatedAt: { type: 'string', format: 'date-time' }
                            },

                        },
                    },
                },
            },
        },
    }, async (request, reply) => {
        const { id } = request.params as { id: string }
        const ticket = await getUseCase.execute(id, request.user)
        return reply.status(200).send({ success: true, data: ticket })
    })

    // POST /api/v1/tickets/:id/assign — only admin
    app.post('/:id/assign', {
        preHandler: [authenticate, authorize('admin')],
        schema: {
            tags: ['Tickets'],
            summary: 'Assign a ticket to an agent',
            security: [{ bearerAuth: [] }],
            params: {
                type: 'object',
                required: ['id'],
                properties: {
                    id: { type: 'string' },
                },
            },
            body: {
                type: 'object',
                required: ['agentId'],
                properties: {
                    agentId: { type: 'string' },
                },
            },
            response: {
                200: {
                    type: 'object',
                    properties: {
                        data: {
                            type: 'object',
                            properties: {
                                id: { type: 'string' },
                                organizationId: { type: 'string' },
                                createdById: { type: 'string' },
                                assignedToId: { type: 'string' },
                                title: { type: 'string' },
                                description: { type: 'string' },
                                status: { type: 'string' },
                                priority: { type: 'string' },
                                resolvedAt: { type: 'string', format: 'date-time' },
                                closedAt: { type: 'string', format: 'date-time' },
                                createdAt: { type: 'string', format: 'date-time' },
                                updatedAt: { type: 'string', format: 'date-time' }
                            },
                        },
                    },
                },
            },
        }
    }, async (request, reply) => {
        const { id } = request.params as { id: string }
        const { agentId } = assignTicketSchema.parse(request.body)
        const ticket = await assignUseCase.execute({ ticketId: id, agentId }, request.user)
        return reply.status(200).send({ success: true, data: ticket })
    })

    // POST /api/v1/tickets/:id/resolve — agent and admin
    app.post('/:id/resolve', {
        preHandler: [authenticate, authorize('agent', 'admin')],
        schema: {
            tags: ['Tickets'],
            summary: 'Resolve a ticket',
            security: [{ bearerAuth: [] }],
            params: {
                type: 'object',
                required: ['id'],
                properties: {
                    id: { type: 'string' },
                },
            },
            response: {
                200: {
                    type: 'object',
                    properties: {
                        data: {
                            type: 'object',
                            properties: {
                                id: { type: 'string' },
                                organizationId: { type: 'string' },
                                createdById: { type: 'string' },
                                assignedToId: { type: 'string' },
                                title: { type: 'string' },
                                description: { type: 'string' },
                                status: { type: 'string' },
                                priority: { type: 'string' },
                                resolvedAt: { type: 'string', format: 'date-time' },
                                closedAt: { type: 'string', format: 'date-time' },
                                createdAt: { type: 'string', format: 'date-time' },
                                updatedAt: { type: 'string', format: 'date-time' }
                            },
                        },
                    },
                },
            },
        }
    }, async (request, reply) => {
        const { id } = request.params as { id: string }
        const ticket = await resolveUseCase.execute(id, request.user)
        return reply.status(200).send({ success: true, data: ticket })
    })

    // POST /api/v1/tickets/:id/start — agent and admin
    app.post('/:id/start', {
        preHandler: [authenticate, authorize('agent', 'admin')],
        schema: {
            tags: ['Tickets'],
            summary: 'Start a ticket',
            security: [{ bearerAuth: [] }],
            params: {
                type: 'object',
                required: ['id'],
                properties: {
                    id: { type: 'string' },
                },
            },
            response: {
                200: {
                    type: 'object',
                    properties: {
                        data: {
                            type: 'object',
                            properties: {
                                id: { type: 'string' },
                                organizationId: { type: 'string' },
                                createdById: { type: 'string' },
                                assignedToId: { type: 'string' },
                                title: { type: 'string' },
                                description: { type: 'string' },
                                status: { type: 'string' },
                                priority: { type: 'string' },
                                resolvedAt: { type: 'string', format: 'date-time' },
                                closedAt: { type: 'string', format: 'date-time' },
                                createdAt: { type: 'string', format: 'date-time' },
                                updatedAt: { type: 'string', format: 'date-time' }
                            },
                        },
                    },
                },
            },
        }
    }, async (request, reply) => {
        const { id } = request.params as { id: string }
        const ticket = await startUseCase.execute(id, request.user)
        return reply.status(200).send({ success: true, data: ticket })
    })

    // POST /api/v1/tickets/:id/close — agent and admin
    app.post('/:id/close', {
        preHandler: [authenticate, authorize('agent', 'admin')],
        schema: {
            tags: ['Tickets'],
            summary: 'Close a ticket',
            security: [{ bearerAuth: [] }],
            params: {
                type: 'object',
                required: ['id'],
                properties: {
                    id: { type: 'string' },
                },
            },
            response: {
                200: {
                    type: 'object',
                    properties: {
                        data: {
                            type: 'object',
                            properties: {
                                id: { type: 'string' },
                                organizationId: { type: 'string' },
                                createdById: { type: 'string' },
                                assignedToId: { type: 'string' },
                                title: { type: 'string' },
                                description: { type: 'string' },
                                status: { type: 'string' },
                                priority: { type: 'string' },
                                resolvedAt: { type: 'string', format: 'date-time' },
                                closedAt: { type: 'string', format: 'date-time' },
                                createdAt: { type: 'string', format: 'date-time' },
                                updatedAt: { type: 'string', format: 'date-time' }
                            },
                        },
                    },
                },
            },
        }
    }, async (request, reply) => {
        const { id } = request.params as { id: string }
        const ticket = await closeUseCase.execute(id, request.user)
        return reply.status(200).send({ success: true, data: ticket })
    })

    // GET /api/v1/tickets/:id/audit-log only admin and agent
    app.get('/:id/audit-log', {
        preHandler: [authenticate, authorize('admin', 'agent')],
        schema: {
            tags: ['Tickets'],
            summary: 'Get ticket audit log',
            security: [{ bearerAuth: [] }],
            params: {
                type: 'object',
                required: ['id'],
                properties: {
                    id: { type: 'string' },
                },
            },
            response: {
                200: {
                    type: 'object',
                    properties: {
                        data: {
                            type: 'array',
                            items: {
                                type: 'object',
                                properties: {
                                    id: { type: 'string' },
                                    ticketId: { type: 'string' },
                                    actorId: { type: 'string' },
                                    action: { type: 'string' },
                                    previousValue: { type: 'object' },
                                    newValue: { type: 'object' },
                                    createdAt: { type: 'string', format: 'date-time' },
                                    actor: {
                                        type: 'object',
                                        properties: {
                                            id: { type: 'string' },
                                            name: { type: 'string' },
                                            role: { type: 'string' }
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
                404: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean', const: false },
                        message: { type: 'string', const: 'Ticket not found' }
                    }
                }
            },

        }
    }, async (request, reply) => {
        const { id } = request.params as { id: string }

        const ticket = await ticketRepo.findById(id)
        if (!ticket) {
            return reply.status(404).send({ success: false })
        }

        const logs = await prisma.auditLog.findMany({
            where: { ticketId: id },
            orderBy: { createdAt: 'desc' },
            include: {
                actor: { select: { id: true, name: true, role: true } }
            }
        })
        console.log(logs)
        return reply.status(200).send({ success: true, data: logs })
    })

}