import { Message } from "../../../generated/prisma/client";

export interface CreateMessageData {
    ticketId: string;
    authorId: string;
    content: string;
    isInternal: boolean;
}

export interface IMessageRepository {
    create(data: CreateMessageData): Promise<Message>;
    findByTicketId(ticketId: string, includeInternal: boolean): Promise<Message[]>;
}