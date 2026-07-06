// src/infrastructure/queue/workers/ticket.worker.ts

import { Worker, Job } from 'bullmq'
import { config } from '@shared/config'
import { logger } from '@shared/logger'
import { EmailService } from '@infrastructure/email/EmailService'
import { prisma } from '@infrastructure/database/prisma/client'
import { TicketStatusVO } from '@domain/value-objects/TicketStatus'
import {
  JobData,
  TicketResolvedJobData,
  TicketAssignedJobData,
  TicketEscalationJobData,
} from '../jobs.types'

const emailService = new EmailService()

async function processJob(job: Job<JobData>): Promise<void> {
  logger.info({ message: 'Processing job', type: job.data.type, id: job.id })

  const { type, data } = job.data

  switch (type) {
    case 'ticket.resolved':
      await handleTicketResolved(data as TicketResolvedJobData)
      break
    case 'ticket.assigned':
      await handleTicketAssigned(data as TicketAssignedJobData)
      break
    case 'ticket.escalation':
      await handleTicketEscalation(data as TicketEscalationJobData)
      break
    default:
      logger.warn({ message: 'Unknown job type' })
  }
}

async function handleTicketResolved(data: TicketResolvedJobData): Promise<void> {
  await emailService.send({
    to: data.customerEmail,
    subject: `Your ticket has been resolved: ${data.ticketTitle}`,
    html: emailService.buildTicketResolveEmail(data.customerName, data.ticketTitle),
  })
}

async function handleTicketAssigned(data: TicketAssignedJobData): Promise<void> {
  await emailService.send({
    to: data.agentEmail,
    subject: `New ticket assigned: ${data.ticketTitle}`,
    html: emailService.buildTicketAssignedEmail(data.agentName, data.ticketTitle),
  })
}

async function handleTicketEscalation(data: TicketEscalationJobData): Promise<void> {
  const ticket = await prisma.ticket.findUnique({
    where: { id: data.ticketId },
  })

  if (!ticket) {
    logger.warn({ message: 'Ticket not found for escalation', ticketId: data.ticketId })
    return
  }

  const status = TicketStatusVO.from(ticket.status)
  if (!status.canTransitionTo('escalated')) {
    logger.info({
      message: 'Ticket cannot be escalated from current status',
      ticketId: data.ticketId,
      currentStatus: ticket.status,
    })
    return
  }

  await prisma.ticket.update({
    where: { id: data.ticketId },
    data: { status: 'escalated' },
  })

  logger.info({ message: 'Ticket escalated', ticketId: data.ticketId })
}

export function createTicketWorker(): Worker {
  const worker = new Worker<JobData>('flowdesk', processJob, {
    connection: { host: config.REDIS_HOST, port: config.REDIS_PORT },
    concurrency: 5,
  })

  worker.on('failed', (job, error) => {
    logger.error({
      message: 'Job failed after all retries',
      jobId: job?.id,
      error: error.message,
    })
  })

  return worker
}