
import { IJobQueue } from "@application/shared/IJobQueue";
import { flowdeskQueue } from "./BullMQClient";
import { JobData } from "./jobs.types";

export class BullMQJobQueue implements IJobQueue {
    async enqueue(job: JobData): Promise<void> {
        await flowdeskQueue.add(job.type, job)
    }
}