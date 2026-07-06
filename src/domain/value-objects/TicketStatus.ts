import { TicketStatus as PrismaTicketStatus } from "../../../generated/prisma/client";
import { ValidationError } from "@shared/errors/AppError";

const VALID_TRANSITIONS: Record<PrismaTicketStatus, PrismaTicketStatus[]> = {
    open: ['assigned', 'escalated'],
    assigned: ['in_progress', 'escalated'],
    in_progress: ['resolved', 'escalated'],
    resolved: ['closed'],
    closed: [],
    escalated: ['assigned']
}

export class TicketStatusVO {
    private constructor(private readonly value: PrismaTicketStatus) { }

    static from(value: PrismaTicketStatus): TicketStatusVO {
        return new TicketStatusVO(value)
    }

    canTransitionTo(next: PrismaTicketStatus): boolean {
        return VALID_TRANSITIONS[this.value].includes(next)
    }

    transitionTo(next: PrismaTicketStatus): TicketStatusVO {
        if (!this.canTransitionTo(next)) {
            throw new ValidationError(
                `Invalid transition: ${this.value} => ${next}`
            )
        }
        return new TicketStatusVO(next)
    }

    getValue(): PrismaTicketStatus {
        return this.value
    }

    isTerminal(): boolean {
        return this.value === 'closed'
    }
}

