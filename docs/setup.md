# Installation & Setup Guide

This guide describes how to install, configure, and launch the Prayatn application for development and self-hosting.

## Option 1: One-Command Startup (Docker Compose)

The fastest way to deploy Prayatn for self-hosting is using Docker Compose.

### Prerequisites
- [Docker](https://docs.docker.com/get-docker/)
- [Docker Compose](https://docs.docker.com/compose/install/)

### Steps
1. Clone the repository and configure your environment files:
   ```bash
   git clone https://github.com/kapoorp99/prayatn.git
   cd prayatn
   cp .env.example .env
   ```
2. Open the `.env` file and customize your settings, particularly `JWT_SECRET` and `APP_ENCRYPTION_KEY` (use a 32-byte base64 key).
3. Build and launch all services:
   ```bash
   docker compose up --build -d
   ```
4. The system will download PostgreSQL, Redis, compile the source files, and start:
   - **Web client:** `http://localhost:4200`
   - **API Server:** `http://localhost:3000`

---

## Option 2: Local Development Setup

To run Prayatn locally for development, follow these steps.

### Prerequisites
- **Node.js:** `>=22.12.0 <23` or `>=24.0.0 <25`
- **PostgreSQL:** Running instance
- **Redis:** Running instance

### Steps
1. Install project dependencies:
   ```bash
   npm install
   ```
2. Set up environment variables:
   ```bash
   cp .env.example .env
   ```
   Provide valid connection strings in your `.env` for `DATABASE_URL` and `REDIS_URL`.

3. Run migrations and database seeds:
   ```bash
   npm run db:migrate
   npm run db:seed
   ```

4. Start development server in watch mode:
   ```bash
   npm run dev
   ```

---

## Database Commands

Deployments are fully scriptable using the following commands:
- **Run Migrations:** `npm run db:migrate`
- **Rollback Migrations:** `npm run db:rollback`
- **Seed Sample Data:** `npm run db:seed`
