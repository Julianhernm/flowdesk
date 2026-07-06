// src/application/shared/IJobQueue.ts
import { JobData } from "@infrastructure/queue/jobs.types";

export interface IJobQueue {
  enqueue(job: JobData): Promise<void>
}