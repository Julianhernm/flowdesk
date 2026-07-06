import { IStorageService } from "@application/shared/IStorageService";
import { ITicketRepository } from "@domain/repositories/ITicketRepository";
import { RequestingUser } from "@domain/entities/RequestingUser";
import { NotFoundError } from "@shared/errors/AppError";
import { assertSameOrganization } from "@application/shared/assertSameOrganization";
import { prisma } from "@infrastructure/database/prisma/client"

interface GetAttachmentUrlOutput {
    url: string,
    filename: string,
    mimeType: string,
    expiresInSeconds: number
}

export class GetAttachmentUrlInputUseCase {
    constructor(
        private readonly storageService: IStorageService,
        private readonly ticketRepo: ITicketRepository
    ) { }

    async execute(
        attachemntId: string,
        requestingUser: RequestingUser
    ): Promise<GetAttachmentUrlOutput> {
        // 1. Find the attachment
        const attachment = await prisma.attachment.findUnique({
            where: { id: attachemntId },
            include: { message: { include: { ticket: true } } }
        })

        if (!attachment) throw new NotFoundError('Attachment')

        // 2. Verify existence and organization alignment
        const ticket = attachment.message.ticket
        assertSameOrganization(ticket.organizationId, requestingUser)

        // 3. Custommers can only see public attachments
        if (requestingUser.role === 'customer' &&
            ticket.createdById !== requestingUser.id) {
            throw new NotFoundError('Attachment')
        }

        // 4. Generate pre-signed URL. Default 1 hour
        const expiresInSeconds =  60 * 60
        const url = await this.storageService.getPresigneUrl(
            attachment.storageKey,
            expiresInSeconds
        )

        return {
            url,
            filename: attachment.filename,
            mimeType: attachment.mimeType,
            expiresInSeconds
        }
    
    }

}