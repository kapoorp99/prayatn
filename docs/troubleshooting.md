# Troubleshooting Guide

This guide covers common issues, warnings, and error resolutions when self-hosting or developing for Prayatn.

## 1. Startup Failures

### Missing required env variables
If you see the error:
`[Startup Failure] Missing required environment variables: DATABASE_URL, JWT_SECRET, APP_ENCRYPTION_KEY`
- **Fix:** Verify you have copied `.env.example` to `.env` and filled in all required fields. Check that you have restarted the NestJS server.

### Redis Connection Error
If the queue throws a Redis connection refused error:
- **Fix:** If running locally, check that Redis is running (`redis-cli ping` returns `PONG`). If running in Docker, ensure `REDIS_HOST` is set to `redis` and they share the same bridge network.

---

## 2. Google OAuth Integration

### Redirect URL mismatch
If Google OAuth redirect throws a callback error:
- **Fix:** Verify that the callback URL in your Google Developer Console matches the `GOOGLE_OAUTH_REDIRECT_URI` environment variable exactly (typically `http://localhost:3000/integrations/google/callback`).

---

## 3. Gemini AI / Parsing Errors

### Model generates empty matches
If resume matching fails or returns degraded scores:
- **Fix:** Check that your `GEMINI_API_KEY` is valid and the selected default model matches the model names supported (e.g. `gemini-2.5-flash` or `gemini-2.5-pro`).
- Use the System Diagnostics dashboard under `/settings/system-health` to check if Gemini is properly configured.
