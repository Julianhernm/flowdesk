import { Queue, Worker, QueueEvents, Job } from 'bullmq';
import { config } from '@shared/config';
import { logger } from '@shared/logger';
import { JobData } from './jobs.types';


const connection = {
    host: config.REDIS_HOST,
    port: config.REDIS_PORT,
}

//the main queue - all jobs go here
export const flowdeskQueue = new Queue<JobData>('flowdesk', {
    connection,
    defaultJobOptions: {
        attempts: 3, // Retry 3 times if it fails
        backoff: {
            type: 'exponential',
            delay: 1000 // 1s, 2s, 4s betwen attemps
        },
        removeOnComplete: { count: 100 }, // Keep last 100 completed
        removeOnFail: { count: 500 } // Keep last 500 failed
    }
})

// Type helper to enqueue jobs
export async function enqueueJob(job: JobData): Promise<void> {
    await flowdeskQueue.add(job.type, job, {
        jobId: `${job.type}-${Date.now()}`,
    })

    logger.debug({ message: 'Job enqueued', type: job.type })
}

// Event monitoring in the queue
export function createQueueEvents(): QueueEvents {
    const events = new QueueEvents('flowdesk', { connection });

    events.on('completed', ({ jobId }) => {
        logger.info({ message: 'Job completed', jobId })
    })

    events.on('failed', ({ jobId, failedReason }) => {
        logger.error({ message: 'Job failed', jobId, reason: failedReason })
    })

    return events
}