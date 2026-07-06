// src/infrastructure/queue/jobs.types.ts

export interface TicketResolvedJobData {
    ticketId: string;
    ticketTitle: string;
    customerEmail: string;
    customerName: string;
    resolvedAt: string;
}

export interface TicketAssignedJobData {
    ticketId: string;
    ticketTitle: string;
    agentEmail: string;
    agentName: string;
}

export interface TicketEscalationJobData {
    ticketId: string;
    organizationId: string;
}

export type JobData = 
    | { type: 'ticket.resolved'; data: TicketResolvedJobData}
    | { type: 'ticket.assigned'; data: TicketAssignedJobData}
    | { type: 'ticket.escalation'; data: TicketEscalationJobData}