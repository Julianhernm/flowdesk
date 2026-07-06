export const AudiActions = {
    TICKET_CREATED:         'ticket.created',
    TICKET_ASSIGNED:        'ticket.assigned',
    TICKET_STATUS_CHANGED:  'ticket.status.changed',
    TICKET_RESOLVED:        'ticket.resolved',
    TICKET_CLOSED:          'ticket.closed',
    TICKET_ESCALATED:       'ticket.escalated',
    MESSAGE_CREATED:        'message.created',
    ATTACHMENT_UPLOADED:    'attachment.uploaded'
} as const

export type AudiAction = typeof AudiActions[keyof typeof AudiActions]

