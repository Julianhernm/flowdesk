import { Ticket, TicketStatus, TicketPriority } from "../../../generated/prisma/client";

export interface ITicketRepository {
    create(data: CreateTicketData): Promise<Ticket>;
    findById(id: string): Promise<Ticket | null>;
    findAll(filters: FindAllFilters): Promise<{ tickets: Ticket[]; total: number}>
    update(id: string, data: UpdateTicketData): Promise<Ticket>;
}

export interface FindAllFilters {
    organizationId: string;
    status?: TicketStatus;
    priority?: TicketPriority;
    assignedToId?: string;
    createdById?: string;
    page: number;
    limit: number;
}

export interface CreateTicketData {
    organizationId: string;
    createdById: string;
    title: string;
    description: string;
    priority: TicketPriority;
}

export interface UpdateTicketData {
    status?: TicketStatus;
    assignedToId?: string | null;
    resolvedAt?: Date | null;
    closedAt?: Date | null;
}