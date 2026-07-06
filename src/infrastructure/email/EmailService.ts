import { logger } from "@shared/logger";
import { config } from "@shared/config";

interface SendEmailOptions {
    to: string;
    subject: string;
    html: string;
}

export class EmailService {
    async send(options: SendEmailOptions): Promise<void> {
        if (config.NODE_ENV === 'development') {
            logger.info({
                message: 'Email sent (development mode)',
                to: options.to,
                subject: options.subject
            });
            return; // In dev mode we don't send real emails
        }
        // In production we would use a real email service (SendGrid, AWS SES, etc.)
    }

    buildTicketResolveEmail(customerName: string, ticketTitle: string): string {
        return `
        <h1> Your ticket has been resolved </h1>
        <p> Hi ${customerName},</p>
        <p> We are happy to inform you that the ticket "${ticketTitle}" has been resolved by our team.</p>
        <p> If you have any other questions, feel free to contact us.</p>
        <p> Best regards,</p>
        <p> Flowdesk Team </p>
        `

        //In production here would go SendGrid, Resend, etc.
        //await sendgrid.send({ ... })
    }

    buildTicketAssignedEmail(agentName: string, ticketTitle: string): string {
        return `
        <h1> new ticket assigned to you</h1>
        <p>Hi ${agentName}, </p>
        <p>The ticket <strong>${ticketTitle}</strong> has been assigned to you</p>
        <p>Please start working on it as soon as possible</p>
        <p>Best regards,</p>
        <p>Flowdesk Team</p>
        `
    }
}