import fastify, { FastifyInstance } from "fastify";
import multipart from "@fastify/multipart";
import { authenticate } from "@presentation/middlewares/authenticate";
import { MinIOAdapter } from "@infrastructure/storage/MinIOAdapter";
import { PrismaTicketRepository } from "@infrastructure/database/prisma/repositories/PrismaTicketRepository";
import { UploadAttachmentUseCase } from "@application/attachments/UploadAttachment";
import { GetAttachmentUrlInputUseCase } from "@application/attachments/GetAttachmentUrl.usecase";

export async function attachmentRoutes(app: FastifyInstance): Promise<void> {
    // Register attachment routes
    await app.register(multipart)
    // app.addContentTypeParser('application/json', {parseAs: 'buffer'}, (request, response) => {
    //     done(null, body)
    // })

    const storageService = new MinIOAdapter()
    const ticketRepo = new PrismaTicketRepository()
    const uploadUseCase = new UploadAttachmentUseCase(storageService, ticketRepo)
    const getUrlUseCase = new GetAttachmentUrlInputUseCase(storageService, ticketRepo)

    // POST /api/v1/tickets/:ticketId/messages/:messageId/attachments
    app.post('/:ticketId/messages/:messageId/attachments', {
        preHandler: [authenticate],
        schema: {
            tags: ['Attachments'],
            summary: 'Upload an attachment',
            security: [{ bearerAuth: [] }],
            params: {
                type: 'object',
                required: ['ticketId', 'messageId'],
                properties: {
                    ticketId: { type: 'string' },
                    messageId: { type: 'string' }
                },
            },
            consumes: ['multipart/form-data', 'application/json'],
            body : {
                type: 'object',
                properties: {
                    file: { type: 'string', format: 'binary' }
                }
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
                                messageId: { type: 'string' },
                                filename: { type: 'string' },
                                mimeType: { type: 'string' },
                                size: { type: 'number' },
                                url: { type: 'string' },
                            }
                        }
                    }
                },

                400: {
                    description: 'Invalid request'
                },
                401: {
                    description: 'Unauthorized'
                },
                404: {
                    description: 'Ticket or message not found'
                },
                413: {
                    description: 'File too large'
                },
                415: {
                    description: 'Unsupported file type'
                }
            }
        },
        attachValidation: true
    }, async (request, reply) => {

        const { ticketId, messageId } = request.params as { ticketId: string, messageId: string }

        // Read file
        const file = await request.file()
        if (!file) {
            return reply.status(400).send({
                success: false,
                error: { code: 'VALIDATION_ERROR', message: 'No file provided' }
            })
        }

        // Conver stream to buffer
        const chuncks: Buffer[] = []
        for await (const chunck of file.file) {
            chuncks.push(chunck)
        }

        const buffer = Buffer.concat(chuncks)

        const attachment = await uploadUseCase.execute(
            {
                ticketId,
                messageId,
                buffer,
                filename: file.filename,
                mimeType: file.mimetype
            },
            request.user)

        return reply.status(201).send({ success: true, data: attachment })

    })

    // GET /api/v1/attachments/:id/url
    app.get(
        '/attachments/:id/url',
        {
            preHandler: [authenticate],
            schema: {
                tags: ['Attachments'],
                summary: 'Get attachment URL',
                security: [{ bearerAuth: [] }],
                params: {
                    type: 'object',
                    required: ['id'],
                    properties: {
                        id: { type: 'string' }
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
                                    url: { type: 'string' }
                                }
                            }
                        }
                    },
                    400: {
                        description: 'Invalid request'
                    },
                    401: {
                        description: 'Unauthorized'
                    },
                    404: {
                        description: 'Attachment not found'
                    }
                }
            }
        },
        async (request, reply) => {
            const { id } = request.params as { id: string }
            const result = await getUrlUseCase.execute(id, request.user)
            return reply.status(200).send({ success: true, data: result })
        },
    )
}