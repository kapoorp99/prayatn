export enum DomainEventName {
  SystemStarted = 'system.started',
  JobFailed = 'job.failed',
}

export interface DomainEvent<TPayload = Record<string, unknown>> {
  id: string;
  name: DomainEventName | string;
  occurredAt: string;
  payload: TPayload;
}

export type EventHandler<TPayload = Record<string, unknown>> = (
  event: DomainEvent<TPayload>,
) => Promise<void> | void;

export const eventRegistry = {
  [DomainEventName.SystemStarted]:
    'Emitted when the API finishes bootstrapping.',
  [DomainEventName.JobFailed]:
    'Emitted when a background job exhausts retries.',
} as const;
