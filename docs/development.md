# Development Startup

## Prerequisites

- Node 24 LTS, or Node 22.12.0 or newer within the Node 22 LTS line
- npm 10+
- Docker Desktop

## Start Infrastructure

```sh
docker compose up -d
```

PostgreSQL runs on `localhost:5432` and Redis runs on `localhost:6379`.

## Start Apps

```sh
npm run dev:web
npm run dev:api
```

Copy `.env.example` to `.env` before running application services locally.
