import { Injectable, Logger } from '@nestjs/common';
import type { DomainEvent, EventHandler } from '@prayatn/shared-events';
import { randomUUID } from 'crypto';

@Injectable()
export class EventBusService {
  private readonly logger = new Logger(EventBusService.name);
  private readonly handlers = new Map<string, EventHandler[]>();

  create<TPayload>(name: string, payload: TPayload): DomainEvent<TPayload> {
    return {
      id: randomUUID(),
      name,
      occurredAt: new Date().toISOString(),
      payload,
    };
  }

  subscribe<TPayload>(name: string, handler: EventHandler<TPayload>) {
    const handlers = this.handlers.get(name) ?? [];
    handlers.push(handler as EventHandler);
    this.handlers.set(name, handlers);
  }

  async publish(event: DomainEvent) {
    this.logger.log({ event }, `Publishing event ${event.name}`);
    const handlers = this.handlers.get(event.name) ?? [];

    for (const handler of handlers) {
      try {
        await handler(event);
      } catch (error) {
        this.logger.error(
          { error, event },
          `Event handler failed for ${event.name}`,
        );
      }
    }
  }
}
