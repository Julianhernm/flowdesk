import Fastify, { FastifyInstance, FastifyError } from 'fastify'
import helmet from '@fastify/helmet'
import cors from '@fastify/cors'
import swagger from '@fastify/swagger'
import swaggerUI from '@fastify/swagger-ui'
import swaggerMultiPart from '@fastify/multipart'
import { config } from '@shared/config'
import { logger } from '@shared/logger'
import { authRoutes } from '@presentation/routes/v1/auth.routes'
import { ZodError } from 'zod'
import { AppError } from '@shared/errors/AppError'
import { ticketRoutes } from '@presentation/routes/v1/tickets.routes'
import { messageRoutes } from '@presentation/routes/v1/messages.routes'
import { SocketAdapter } from '@infrastructure/websocket/SocketAdapter'
import { attachmentRoutes } from '@presentation/routes/v1/attachments.routes'
import { setupMinioBucket } from '@infrastructure/storage/setupMinio'
import { IRealtimeService } from '@application/shared/IRealtimeService';
import { TokenService } from '@domain/service/TokenService'

const tokenService = new TokenService()

import rateLimit from '@fastify/rate-limit'

export interface AppInstance {
    fastify: FastifyInstance,
    socketAdapter: SocketAdapter
}

export async function buildApp(): Promise<AppInstance> {
    const fastify = Fastify({
        logger: false,
        trustProxy: true,
        ajv: {
            customOptions:{
                strict: false
            }
        }
    })

    //safety first
    await fastify.register(helmet, {
        contentSecurityPolicy: {
            directives: {
                defaultSrc: ["'self'"],
                scriptSrc: ["'self'"],
                styleSrc: ["'self'", "'unsafe-inline'"],
                imgSrc: ["'self'", 'data:', 'https:']
            }
        },
        hsts: {
            maxAge: 31_536_000, // 1 year
            includeSubDomains: true,
        }
    })
    await fastify.register(cors, {
        origin: config.NODE_ENV === 'production'
            ? ['http://localhost:3000']
            : true,
        credentials: true,
    })


    await fastify.register(swagger, {
        openapi: {
            openapi: '3.0.0',
            info: {
                title: 'FlowDesk API',
                description: 'B2B SaaS support ticket management platform — REST API with real-time updates',
                version: '1.0.0',
                contact: {
                    name: 'Julian Hernández',
                    url: 'https://github.com/Julianhernm'
                }
            },
            servers: [
                { url: 'http://localhost:3000', description: 'Development' }
            ],
            tags: [
                { name: 'Auth', description: 'Authentication and session management' },
                { name: 'Tickets', description: 'Ticket lifecycle management' },
                { name: 'Messages', description: 'Ticket conversation threads' },
                { name: 'Attachments', description: 'File upload and retrieval' },
            ],
            components: {
                securitySchemes: {
                    bearerAuth: {
                        type: 'http',
                        scheme: 'bearer',
                        bearerFormat: 'JWT'
                    }
                }
            }
        }
    })

    await fastify.register(swaggerUI, {
        routePrefix: '/docs',
        uiConfig: {
            docExpansion: 'list',
            deepLinking: true
        }
    })
    // Rate limit
    await fastify.register(rateLimit, {
        global: true,
        max: 100, // 100 request
        timeWindow: '1 minute', // per minute
        keyGenerator: (request) => {
            // Note: we decode the JWT here because the rate limit (onRequest)
            // runs before the authenticate middleware (preHandler) in the
            // Fastify lifecycle. This is necessarily a controlled duplication — see authenticate.ts for the canonical logic.
            if (request.headers.authorization?.startsWith('Bearer ')) {
                try {
                    const token = request.headers.authorization.slice(7)
                    const payload = tokenService.verifyAccessToken(token)
                    if (payload?.sub) {
                        request.user = {
                            id: payload.sub,
                            orgId: payload.orgId,
                            role: payload.role,
                        }
                        return payload.sub // Use user ID as the rate limit key
                    }
                } catch {
                    // Fall back to IP on invalid token
                }
            }
            return request.ip // Fall back to IP as the rate limit key
        },
        errorResponseBuilder: (request, context) => {
            const target = request.user?.id ? `User ${request.user.id}` : `IP ${request.ip}`
            return {
                statusCode: context.statusCode,
                success: false,
                error: {
                    code: 'RATE_LIMIT_EXCEEDED',
                    message: `Too many request for ${target}. Try again in ${context.after}`,
                    // Optionally return these as raw fields in the response body
                    ip: request.ip,
                    userId: request.user?.id
                },
            }
        },
    })


    const proxyRealtime: IRealtimeService = {
        emitToOrganization: (orgId, event, data) => {
            socketAdapter?.emitToOrganization(orgId, event, data)
        },
        emitToTicket: (ticketId, event, data) => {
            socketAdapter?.emitToTicket(ticketId, event, data)
        },
        emitToUser: (userId, event, data) => {
            socketAdapter?.emitToUser(userId, event, data)
        },
    }

    fastify.get('/health', async () => ({
        status: 'ok',
        timestamp: new Date().toISOString(),
        environment: config.NODE_ENV,
    }))

    fastify.setErrorHandler((error: FastifyError, request, reply) => {

        //Zod validation errors
        if (error instanceof ZodError) {
            return reply.status(400).send({
                success: false,
                error: {
                    code: 'VALIDATION_ERROR',
                    issues: error.flatten().fieldErrors
                }
            })
        }

        //Domain errors
        if (error instanceof AppError) {
            return reply.status(error.statusCode).send({
                success: false,
                error: { code: error.code, message: error.message }
            })
        }

        //Rate limit errors
        if (error.statusCode === 429 || error.statusCode === 403) {
            const rateLimitError = error as any;
            logger.warn({
                message: rateLimitError.error?.message || 'Rate limit exceeded',
                url: request.url,
                method: request.method,
                ip: request.ip,
                userId: request.user?.id
            })
            return reply.status(error.statusCode).send({
                success: false,
                error: rateLimitError.error
            })
        }


        logger.error({
            message: error.message,
            stack: error.stack,
            url: request.url,
            method: request.method
        })

        const statusCode = error.statusCode ?? 500

        logger.error({
            message: error.message,
            stack: error.stack,
            url: request.url
        })
        return reply.status(500).send({
            success: false,
            error: { code: 'INTERNAL_ERROR', message: 'Internal server error' },
        })
    })


    //Routes
    await fastify.register(authRoutes, { prefix: '/api/v1/auth' })
    await fastify.register(ticketRoutes, { prefix: '/api/v1/tickets', realtimeService: proxyRealtime })
    await fastify.register(messageRoutes, { prefix: '/api/v1/tickets', realtimeService: proxyRealtime })
    await setupMinioBucket()
    await fastify.register(attachmentRoutes, { prefix: '/api/v1/tickets' })
    await fastify.ready()
    const socketAdapter = new SocketAdapter(fastify.server)

    return { fastify, socketAdapter }
}