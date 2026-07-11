# Prayatn User Guide

Welcome to **Prayatn**, your self-hosted, open-source AI Recruiter Workspace. Prayatn is designed to streamline your recruitment process by leveraging Gemini AI for resume analysis, managing job descriptions, scoring candidates, and running automated email outreach campaigns directly from your Gmail inbox.

---

## Table of Contents

1. [Dashboard & System Overview](#1-dashboard--system-overview)
2. [Candidate Library & Resume Management](#2-candidate-library--resume-management)
3. [Job Descriptions & AI ATS Matching](#3-job-descriptions--ai-ats-matching)
4. [Outreach Campaigns & Drip Sequences](#4-outreach-campaigns--drip-sequences)
5. [Integrations & Connected Accounts](#5-integrations--connected-accounts)
6. [AI Providers & Settings Configuration](#6-ai-providers--settings-configuration)
7. [System Diagnostics & Health Monitor](#7-system-diagnostics--health-monitor)
8. [Git Hooks & Automated Quality Assurance (Husky)](#8-git-hooks--automated-quality-assurance-husky)

---

## 1. Dashboard & System Overview

The **Dashboard** serves as the command center for your recruiting pipeline. Upon logging in, you will be presented with:

- **Key Metrics**: Total resumes saved, active email drip campaigns, and your average AI-generated candidate match rate.
- **Recent Activity Log**: Real-time updates showing recent events like newly uploaded resumes, AI analysis completion, and outgoing campaign email dispatches.
- **System Health Indicator**: Quick view of API status, Database latency, and Redis queue throughput to ensure smooth execution of background automation.

---

## 2. Candidate Library & Resume Management

The **Library** is where you store and manage your talent pool.

### Adding Candidates & Resumes

- Navigate to the **Library** section from the sidebar.
- Click **Upload Resumes** to upload candidate files (PDF, DOCX).
- The system automatically parses basic contact information (Name, Email, Phone, Social Profiles) and updates the candidate lists.

### Candidate Profiles

- Click on any candidate's name to view their full profile page.
- Review their parsed skills, experience timeline, education, and previous matching history.
- Manually edit details or add tags to group candidates for future outreach campaigns.

---

## 3. Job Descriptions & AI ATS Matching

Prayatn leverages Google Gemini AI to review candidates against your job requirements.

### Managing Job Descriptions (JDs)

- Navigate to **Job Descriptions** in the sidebar.
- Add a new Job Description by pasting the job title, department, key requirements, and text.
- Save and organize JDs by status (Active, Draft, Closed).

### AI Match Analyses

- Open a candidate profile or navigate to the **Analyses** page.
- Choose a Candidate and a Job Description, then trigger the **Analyze Profile** action.
- Gemini AI will read the resume and the JD to provide:
  - **Match Score (0-100%)**: An overall compatibility rating.
  - **Key Matches**: Strengths and skills the candidate possesses matching the JD.
  - **Gaps & Discrepancies**: Missing credentials or requirements.
  - **AI Recommendation**: Detailed reasoning on whether to proceed with outreach.

---

## 4. Outreach Campaigns & Drip Sequences

Once you have qualified candidates, you can launch automated outreach sequences directly from Prayatn.

### Contact Management

- Manage your outreach lists under **Outreach > Contacts**.
- Import candidates from the Library or add them manually.

### Email Templates

- Create reusable outreach templates in **Outreach > Templates**.
- Use dynamic placeholders like `{{firstName}}`, `{{lastName}}`, and `{{jobTitle}}` to personalize messages automatically.

### Drip Sequences & Campaigns

- Navigate to **Outreach > Sequences** to construct step-by-step follow-up flows.
- Specify:
  - **Step 1 (Initial Email)**: Select your initial outreach template and specify delays.
  - **Step 2+ (Follow-ups)**: Add subsequent conditional follow-up emails sent automatically if the contact does not reply within a specific timeframe (e.g., 3 days).
- Launch your campaign by assigning your list of candidates and clicking **Start Sequence**.

---

## 5. Integrations & Connected Accounts

Prayatn utilizes your direct integrations to send emails and store files.

- Go to **Settings > Connected Accounts**.
- **Google Integration (OAuth)**: Link your Google Workspace account. This enables Prayatn to:
  - Send campaign emails directly through your personal Gmail inbox (avoiding spam filters).
  - Sync attachments and read inbound replies to automatically pause follow-up sequences once a candidate responds.

---

## 6. AI Providers & Settings Configuration

Customize how the AI parses and rates candidates.

- **AI Providers**: Set up your Google Gemini API Key and select model variants (e.g., `gemini-1.5-flash` or `gemini-1.5-pro`).
- **AI Preferences**: Configure prompt templates and system guidelines to tune the ATS matching severity and style.
- **AI Activity**: Monitor token usage, cost estimates, and API latencies.

---

## 7. System Diagnostics & Health Monitor

Because Prayatn runs automated background workers, a built-in health dashboard is provided under **Diagnostics**.

- **Service Status**: Verify that the main Web API, PostgreSQL database, Redis instance, and BullMQ worker threads are fully operational.
- **Job Queues**: Check the queue status of background jobs (active, delayed, failed) responsible for scheduled email dispatches.
- **Log Viewer**: View error messages and trace issues with integrations or background workers.

---

## 8. Git Hooks & Automated Quality Assurance (Husky)

To maintain code standards, Prayatn uses **Husky** to automate code quality checks directly in your local Git workspace. These checks run automatically when you run Git actions.

### Active Hooks

#### 1. Pre-Commit Hook (`pre-commit`)

- **Trigger**: Runs automatically when you execute `git commit`.
- **Action**: Executes `npx lint-staged`.
- **Behavior**: Prettifies and formats only the files you have staged for commitment. This ensures that no poorly formatted file enters the repository history.

#### 2. Pre-Push Hook (`pre-push`)

- **Trigger**: Runs automatically when you execute `git push`.
- **Action**: Runs the linter (`npm run lint`) followed by a production build check (`npm run build`).
- **Behavior**: Blocks the push if there are any linting warnings/errors or TypeScript compiler errors. This guarantees that code pushed to remote branches is always deployable.

### Setup and Management

#### Enabling Hooks

The hooks are configured automatically during dependency installation (`npm install`) via the `prepare` script. If you need to reinstall them manually, run:

```bash
npx husky
```

#### Bypassing Hooks (Emergency Only)

If you need to bypass checks (for example, pushing an emergency documentation update that does not require a full build check), you can append the `--no-verify` flag to your git commands:

```bash
git commit -m "docs: minor update" --no-verify
git push origin dev --no-verify
```
