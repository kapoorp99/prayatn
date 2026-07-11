# Release Readiness Checklist

This document details the checklist to follow before creating a new tag or releasing a build of Prayatn.

## 1. Code Quality & Verification
- [ ] Run formatter: `npm run format`
- [ ] Run linter: `npm run lint`
- [ ] Ensure all unit and integration tests pass: `npm run test`
- [ ] Ensure the project compiles: `npm run build`

## 2. Dependency & Security Scans
- [ ] Check for deprecated/outdated packages: `npm outdated`
- [ ] Run security audit: `npm audit`
- [ ] Check environment validation boots successfully if keys are missing.

## 3. Database & Self-Hosting Verification
- [ ] Verify migration executes clean from scratch: `npm run db:migrate`
- [ ] Verify database seed populates successfully: `npm run db:seed`
- [ ] Verify rollback drops and restores schemas cleanly: `npm run db:rollback`
- [ ] Test Docker Compose startup: `docker compose up --build`
- [ ] Verify `/ready` and `/health` public endpoints respond with status `ok`.

## 4. Documentation & Release Tagging
- [ ] Update `CHANGELOG.md` with new features, bug fixes, and changes.
- [ ] Update application version inside `package.json`.
- [ ] Tag git repository with the target version (e.g. `v0.1.0-rc1` or `v0.1.0`).
