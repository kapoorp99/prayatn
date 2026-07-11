# Prayatn — Open-Source AI Recruiter Workspace

Prayatn is a self-hosted, open-source workspace built for modern recruitment teams to manage candidate resumes, analyze profiles against job descriptions using Gemini AI, and run automated follow-up sequences directly from their own Gmail inboxes.

---

## Visual Preview & Interface

```text
+----------------------------------------------------------------------------+
|  Prayatn Recruiter Workspace                                    v0.1.0     |
+----------------------------------------------------------------------------+
|  [Dashboard]          Library: 24 Resumes Saved                            |
|  [Library]            Active Campaigns: 2 Drip Flows                       |
|  [Job Descriptions]   ATS Match Rate: 84% Average                          |
|  [Analyses]                                                                |
|                       +---------------------------------------------+      |
|  [Outreach v]         | System Diagnostics: Healthy                 |      |
|    Dashboard          | API: 0ms  | DB: 12ms  | Redis: 3ms          |      |
|    Contacts           +---------------------------------------------+      |
|    Campaigns                                                               |
|    Sequences          +---------------------------------------------+      |
|    Analytics          | Recent Activity Log                         |      |
|                       | -> Initial Tech Outreach (Alice Johnson)    |      |
|  [Diagnostics] (*)    | -> AI personalization generated             |      |
+----------------------------------------------------------------------------+
```

---

## Core System Architecture

Prayatn utilizes an asynchronous event-driven design to ensure scale and stability during high-volume email workflows.

```mermaid
graph TD
  Web[React Client /apps/web] -->|REST Request| API[NestJS Server /apps/api]
  API -->|SQL queries| DB[(PostgreSQL Database)]
  API -->|Register tasks| Redis[(Redis Queue)]
  Redis -->|Process drip sequences| Worker[BullMQ Workers]
  Worker -->|Send messages| Gmail[Google Gmail SMTP API]
  API -->|ATS parsing matching| Gemini[Google Gemini AI API]
```

---

## Quick Start (Docker Compose)

Launch the entire workspace with a single command:

1. Clone the repository and copy the env example:
   ```bash
   git clone https://github.com/kapoorp99/prayatn.git
   cd prayatn
   cp .env.example .env
   ```
2. Open `.env` and fill out your required credentials (JWT, db, encryption key, etc.).
3. Start the containers:
   ```bash
   docker compose up --build -d
   ```
4. Access the web client at `http://localhost:4200` and the API service at `http://localhost:3000`.

---

## Local Development Setup

If you prefer to run the services outside Docker:

### Setup
```bash
# Install dependencies
npm install

# Setup local database migrations
npm run db:migrate

# Seed sample data (Demo user, resume, templates)
npm run db:seed
```

### Run
```bash
# Start both Web and API watch services
npm run dev
```

---

## System Roadmap

- **v0.1.0 (Current Release):** Foundation, ATS scoring, OAuth integrations, scheduled campaign wizard, follow-up sequences builder, and system health dashboard.
- **v0.2.0:** Calendar scheduling integrations, multi-channel outreach support (LinkedIn, email, phone), advanced AI agent templates, team workspaces, and analytics dashboard reports.

---

## Frequently Asked Questions (FAQ)

### Q: Why do I see a "Missing Configuration" status for Gmail or Google Drive?
- **A:** This status indicates that Google OAuth client credentials are configured in your `.env` but the user has not connected their Google account yet. Connect your account in Settings > Connected Accounts.

### Q: How do I generate the App Encryption Key?
- **A:** You can generate a standard 32-byte base64 encryption key in your terminal with:
  ```bash
  node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
  ```

---

## Contributing Guidelines

Please read our [Contributing Guide](CONTRIBUTING.md) to understand coding styles, commit rules, and branch guidelines before opening pull requests.

---

## License & Policy

- This project is released under the [MIT License](LICENSE).
- For security issues, please review our [Security Policy](SECURITY.md).
