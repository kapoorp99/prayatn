# Changelog

All notable changes to the Prayatn project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-07-09

This is the initial open-source release candidate of Prayatn.

### Added
- **ATS Resume Library:** Support for uploading PDF and DOCX files, parsing, and storing parsed resume structures.
- **Job Matching Engine:** Gemini AI powered ATS matching scores, keyword extraction, and suggestions.
- **Outreach Campaigns:** Connect Google accounts, map Gmail mailboxes, select standard templates, and schedule custom campaigns.
- **Follow-up Sequences:** Sequence builder supporting drip campaigns with customized delays that automatically suspend when replies are received.
- **System Health Diagnostics:** Built-in dashboard to monitor database connection, Redis metrics, API status, and integration states.
- **Diagnostics utilities:** Human-readable copy diagnostics and JSON report download.
- **Security Middlewares:** Global rate limiter and helmet secure headers enabled by default on boot validation.
- **Docker Compose support:** One-command setup configuration for local hosting.
- **Version Endpoint:** Public `/version` API returning commit, environment, and release tags.
