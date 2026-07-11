# System Architecture

This document details the architectural layers and core design principles of the Prayatn application.

## Layout Overview

Prayatn is structured as a monorepo managed by Nx:
- **`apps/api`**: Core NestJS backend service.
- **`apps/web`**: React + Material-UI single-page app frontend.
- **`libs`**: Shared interfaces, utility functions, and types between components.

```mermaid
graph TD
  Client[React App /apps/web] -->|REST APIs| API[NestJS API /apps/api]
  API -->|SQL queries| DB[(PostgreSQL)]
  API -->|Drip queue & Workers| Cache[(Redis Queue)]
  API -->|Integrations| Google[Google Gmail / Drive APIs]
  API -->|AI Model| Gemini[Google Gemini API]
```

## Backend Architecture

The backend is built around NestJS dependency injection layers:
1. **Controllers**: Expose REST endpoints, apply JWT guards, and validate requests via `ValidationPipe`.
2. **Services**: Contain core business processes (e.g. outreach timelines, resume matching, synchronization loops).
3. **Repositories**: Extend a thin base layer to interface with PostgreSQL pools and construct queries.
4. **Queue (BullMQ)**: Manages concurrent background tasks (like drip campaigns) asynchronously.

### Dynamic Schemas
To simplify deployments, the database tables for specific modules (such as notifications, sequences, and templates) are initialized dynamically inside their respective repositories' `ensureSchema()` methods upon starting NestJS, rather than relying on raw SQL migration files.

### Event Bus Pattern
Modules coordinate asynchronously via a localized `EventBusService`. When events occur (e.g., `'reply.received'`, `'email.failed'`, or `'campaign.completed'`), modules listen to and process actions independently (like auto-stopping sequences or inserting in-app notifications).
