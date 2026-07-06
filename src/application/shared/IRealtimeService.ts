export interface IRealtimeService {
    emitToOrganization(organizationId: string, event: string, data: unknown): void;
    emitToTicket(ticketId: string, event: string, data: unknown): void;
    emitToUser(userId: string, event: string, data: unknown): void;
}