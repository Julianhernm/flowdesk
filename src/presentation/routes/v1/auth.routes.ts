import { FastifyInstance } from "fastify"
import { z } from "zod"
import { LoginUseCase } from "@application/auth/Login.usecase"
import { LogoutUseCase } from "@application/auth/Logout.usecase"
import { PrismaUserRepository } from "@infrastructure/database/prisma/repositories/PrismaUserRepository"
import { RedisTokenRepository } from "@infrastructure/cache/RedisTokenRepository"
import { TokenService } from "@domain/service/TokenService"
import { prisma } from "@infrastructure/database/prisma/client"
import { authenticate } from "@presentation/middlewares/authenticate"
import { RefreshTokenUseCase } from "@application/auth/RefreshToken.usecase"
import { RegisterUseCase } from "@application/auth/Register.usecase"
import { authorize } from "@presentation/middlewares/authorize"
import { Role } from "generated/prisma"



//Schema of validation zod
const loginSchema = z.object({
    organizationSlug: z.string().min(1),
    email: z.string().email(),
    password: z.string().min(8),
})

const registerSchema = z.object({
    organizationSlug: z.string().min(1),
    name: z.string().min(2),
    email: z.string().email(),
    password: z.string().min(8),
    role: z.nativeEnum(Role)
})

const refreshSchema = z.object({
    refreshToken: z.string().min(1)
})

export async function authRoutes(app: FastifyInstance): Promise<void> {
    const userRepo = new PrismaUserRepository();
    const tokenRepo = new RedisTokenRepository();
    const tokenService = new TokenService();

    const orgRepo = {
        findBySlug: (slug: string) =>
            prisma.organization.findUnique({ where: { slug } })
    }

    const loginUseCase = new LoginUseCase(userRepo, tokenRepo, tokenService, orgRepo);
    const registerUseCase = new RegisterUseCase(userRepo, tokenRepo, tokenService)
    const refreshTokenUseCase = new RefreshTokenUseCase(tokenRepo, userRepo, tokenService);
    const logoutUseCase = new LogoutUseCase(tokenRepo);

    //POST /api/v1/auth/login
    app.post('/login', {
        config: {
            rateLimit: {
                max: 5,
                timeWindow: '15 minutes'
            }
        },
        schema: {
            tags: ['Auth'],
            summary: 'Login with email and password',
            description: 'Authenticates a user within an organization and returns access + refresh tokens',
            body: {
                type: 'object',
                required: ['organizationSlug', 'email', 'password'],
                properties: {
                    organizationSlug: { type: 'string', example: 'acme-corp' },
                    email: { type: 'string', format: 'email', example: 'agent@acmes.com' },
                    password: { type: 'string', minLength: 8, example: 'Password123!' },
                },
            },
            response: {
                200: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean' },
                        data: {
                            type: 'object',
                            properties: {
                                accessToken: { type: 'string' },
                                refreshToken: { type: 'string' },
                                user: {
                                    type: 'object',
                                    properties: {
                                        id: { type: 'string' },
                                        name: { type: 'string' },
                                        email: { type: 'string' },
                                        role: { type: 'string', enum: ['admin', 'agent', 'customer'] },
                                    },
                                },
                            },
                        },
                    },
                },
                401: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean' },
                        error: {
                            type: 'object',
                            properties: {
                                code: { type: 'string' },
                                message: { type: 'string' },
                            },
                        },
                    },
                },
            },
        },
    }, async (request, reply) => {
        const body = loginSchema.parse(request.body);
        const result = await loginUseCase.execute(body);
        return reply.status(200).send({ success: true, data: result })
    })

    //POST /api/v1/auth/register
    app.post('/register', {
        schema: {
            tags: ['Auth'],
            summary: 'Register a new user',
            description: 'Registers a new user within an organization and returns access + refresh tokens',
            body: {
                type: 'object',
                required: ['organizationSlug', 'name', 'email', 'password'],
                properties: {
                    organizationSlug: { type: 'string', example: 'acme-corp' },
                    name: { type: 'string', example: 'John Doe' },
                    email: { type: 'string', format: 'email', example: "agent@acmes.com" },
                    password: { type: 'string', minLength: 8, example: 'Password123!' },
                    role: { type: 'string', example: 'admin' },
                },
                response: {
                    201: {
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            data: {
                                type: 'object',
                                properties: {
                                    accessToken: { type: 'string' },
                                    refreshToken: { type: 'string' },
                                    user: {
                                        type: 'object',
                                        properties: {
                                            id: { type: 'string' },
                                            name: { type: 'string' },
                                            email: { type: 'string' },
                                            role: { type: 'string' },
                                        },
                                    },
                                },
                            },
                        },
                    },
                    400: {
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            error: {
                                type: 'object',
                                properties: {
                                    code: { type: 'string' },
                                    message: { type: 'string' },
                                },
                            },
                        },
                    },
                },
            },
        },

    },
        async (request, reply) => {
            const body = registerSchema.parse(request.body);
            const result = await registerUseCase.execute(body);
            return reply.status(201).send({ success: true, data: result })
        })

    //POST /api/v1/auth/refresh
    app.post('/refresh', {
        schema: {
            tags: ['Auth'],
            summary: 'Refresh token',
            description: 'Refreshes access and refresh tokens',
            body: {
                type: 'object',
                required: ['refreshToken'],
                properties: {
                    refreshToken: { type: 'string', example: 'refresh-token' },
                },
                response: {
                    200: {
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            data: {
                                type: 'object',
                                properties: {
                                    accessToken: { type: 'string' },
                                    refreshToken: { type: 'string' },
                                },
                            },
                        },
                    },
                    401: {
                        type: 'object',
                        properties: {
                            success: { type: 'boolean' },
                            error: {
                                type: 'object',
                                properties: {
                                    code: { type: 'string' },
                                    message: { type: 'string' },
                                },
                            },
                        },
                    },
                },
            },
        },
    }, async (request, reply) => {
        const { refreshToken } = refreshSchema.parse(request.body);
        const result = await refreshTokenUseCase.execute(refreshToken)
        return reply.status(200).send({ success: true, data: result })
    })

    //POST /api/v1/auth/logout (require authentication)
    app.post('/logout', {
        schema: {
            tags: ['Auth'],
            summary: 'Logout',
            description: 'Logs out the user',
            security: [{ bearerAuth: [] }],
            response: {
                200: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean' },
                        message: { type: 'string' },
                    },
                },
                401: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean' },
                        error: {
                            type: 'object',
                            properties: {
                                code: { type: 'string' },
                                message: { type: 'string' },
                            },
                        },
                    },
                },
            },
        },
        preHandler: authenticate 
    }, async (request, reply) => {
        await logoutUseCase.execute(request.user.id);
        return reply.status(200).send({ success: true, message: 'Logged out' });
    })

    //GET /api/v1/auth/me (require authentication)
    app.get('/me', {
        schema: {
            tags: ['Auth'],
            summary: 'Get current user',
            description: 'Returns the authenticated user profile',
            security: [{ bearerAuth: [] }],
            response: {
                200: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean' },
                        data: {
                            type: 'object',
                            properties: {
                                id: { type: 'string' },
                                name: { type: 'string' },
                                email: { type: 'string' },
                                role: { type: 'string', enum: ['admin', 'agent', 'customer'] },
                            },
                        },
                    },
                },
                404: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean' },
                        error: {
                            type: 'object',
                            properties: {
                                code: { type: 'string' },
                                message: { type: 'string' },
                            },
                        },
                    },
                },
            },
        },
        preHandler: authenticate },
         async (request, reply) => {
        const user = await userRepo.findById(request.user.id);
        if (!user) {
            return reply.status(404).send({ success: false })
        }
        const { passwordHash: _, ...safeUser } = user
        return reply.status(200).send({ success: true, data: safeUser });
    })
}