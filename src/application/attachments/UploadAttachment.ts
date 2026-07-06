import { Attachment } from "../../../generated/prisma/client";
import { IStorageService } from "@application/shared/IStorageService";
import { ITicketRepository } from "@domain/repositories/ITicketRepository";
import { FileValidationService } from "@domain/service/FileValidationService";
import { RequestingUser } from "@domain/entities/RequestingUser";
import { NotFoundError } from "@shared/errors/AppError";
import { assertSameOrganization } from "@application/shared/assertSameOrganization";
import { prisma } from "@infrastructure/database/prisma/client";

interface UploadAttachmentInput {
    ticketId: string,
    messageId: string,
    buffer: Buffer,
    filename: string,
    mimeType: string
}

export class UploadAttachmentUseCase {
    constructor(
        private readonly storageService: IStorageService,
        private readonly ticketRepo: ITicketRepository
    ) {}

    async execute(
        input: UploadAttachmentInput,
        requestingUser: RequestingUser,
    ): Promise<Attachment> {
        // 1. Verify if ticket exist and belong to organization
        const ticket = await this.ticketRepo.findById(input.ticketId)
        if (!ticket) throw new NotFoundError('Ticket');
        assertSameOrganization(ticket.organizationId, requestingUser)

        // 2. Verify message
        const message = await prisma.message.findUnique({
            where: { id: input.messageId}
        })
        if (!message || message.ticketId !== input.ticketId) {
            throw new NotFoundError('Message')
        }

        // 3. Validate file - throw an error if it doesn't pass validation
        new FileValidationService().validate(
            input.filename,
            input.mimeType,
            input.buffer.length
        )

        // 4. Upload file to MinIO with a key
        const folder = `tickets/${input.ticketId}`
        const result = await this.storageService.upload(
            input.buffer,
            input.filename,
            input.mimeType,
            folder
        )

        // 5. Persist the reference in the DB
        return prisma.attachment.create({
            data: {
                messageId: input.messageId,
                filename: result.filename,
                mimeType: result.mimeType,
                sizeBytes: result.sizeBytes,
                storageKey: result.storageKey
            }
        })
    }
}