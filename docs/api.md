# API Endpoint Reference

This reference lists the primary API REST endpoints exposed by the Prayatn backend server.

## Authentication
- **`POST /auth/register`**: Register a new user
- **`POST /auth/login`**: Authenticate credentials and receive a JWT access token
- **`POST /auth/refresh`**: Refresh an expired JWT access token
- **`POST /auth/logout`**: Terminate active session tokens

## Resumes & Analyses
- **`GET /resumes`**: List saved resumes
- **`POST /resumes/upload`**: Upload and parse a PDF/Word resume file
- **`GET /resumes/:id`**: Fetch single resume detail structure
- **`POST /resumes/:id/analyze`**: Run ATS alignment comparison against a job description
- **`GET /analyses`**: List completed ATS matching analysis logs

## Outreach Workspace
- **`GET /outreach/contacts`**: List candidate/recruiter contacts
- **`POST /outreach/contacts`**: Add a new contact
- **`GET /outreach/contacts/:id/insights`**: Fetch timeline, stats, and AI action recommendations for a candidate
- **`GET /outreach/templates`**: List email templates
- **`POST /outreach/campaigns`**: Launch or schedule a new email campaign
- **`GET /outreach/sequences`**: List and configure follow-up sequence flows

## Diagnostics & Health
- **`GET /health`**: Public overall health status (ping)
- **`GET /ready`**: Public database/queue readiness check
- **`GET /health/diagnostics`**: JWT-secured comprehensive system stats (latency, DB, Redis, Queue count, and external integrations)
- **`GET /health/diagnostics/download`**: Export report JSON attachment
