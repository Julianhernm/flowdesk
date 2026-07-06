import 'dotenv/config'
import { buildApp } from './app'
import { config } from '@shared/config'
import { logger } from '@shared/logger'
import { createTicketWorker } from '@infrastructure/queue/workers/ticket.worker'
import { createQueueEvents } from '@infrastructure/queue/BullMQClient'

async function main(): Promise<void> {
    const { fastify, socketAdapter } = await buildApp()

    // Start ticket worker
    const worker = createTicketWorker()
    const queueEvents = createQueueEvents()

    //Graceful shutdown — waits for in-flight requests to finish
    const shutdown = async (signal: string): Promise<void> => {
        logger.info(`${signal} received, closing server...`)
        await worker.close()
        await queueEvents.close()
        await fastify.close()
        logger.info('Server closed successfully')
        process.exit(0)
    }

    process.on('SIGTERM', () => shutdown('SIGTERM'))
    process.on('SIGINT', () => shutdown('SIGINT'))

    try {
        await fastify.listen({ port: config.PORT, host: '0.0.0.0' })
        logger.info(`FlowDesk running on port  ${config.PORT}`)
    } catch (error) {
        logger.error('Error starting the server', error)
        process.exit(1)
    }
}

main()