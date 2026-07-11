import {
  Injectable,
  OnApplicationShutdown,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Job, Queue, Worker } from 'bullmq';

@Injectable()
export class QueueService implements OnModuleInit, OnApplicationShutdown {
  private queue!: Queue;
  private worker!: Worker;
  private handlers = new Map<string, (job: Job) => Promise<unknown>>();

  constructor(private readonly config: ConfigService) {}

  onModuleInit() {
    const connection = {
      host: this.config.get<string>('REDIS_HOST', 'localhost'),
      port: Number(this.config.get<string>('REDIS_PORT', '6379')),
    };

    this.queue = new Queue('default', { connection });
    this.worker = new Worker(
      'default',
      async (job: Job) => {
        const handler = this.handlers.get(job.name);
        if (handler) {
          return handler(job);
        }
      },
      {
        connection,
        concurrency: 5,
      },
    );
  }

  registerHandler(name: string, handler: (job: Job) => Promise<unknown>) {
    this.handlers.set(name, handler);
  }

  addJob<T>(name: string, data: T) {
    return this.queue.add(name, data, {
      attempts: 3,
      backoff: { type: 'exponential', delay: 1000 },
      removeOnComplete: false,
      removeOnFail: false,
    });
  }

  async getJob(id: string) {
    return this.queue.getJob(id);
  }

  async getJobCounts() {
    return this.queue.getJobCounts();
  }

  async healthCheck(): Promise<boolean> {
    await this.queue.getJobCounts();
    return true;
  }

  async onApplicationShutdown() {
    await this.worker?.close();
    await this.queue?.close();
  }
}
