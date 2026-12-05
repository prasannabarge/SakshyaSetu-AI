# Security Architecture & Threat Model

## Core Security Controls

1. **Authentication & Authorization**:
   - Users authenticate via Supabase Auth.
   - FastAPI validates Bearer JWTs on every protected route via JWKS or verified HS256 secret.
   - Every resource query (`cases`, `evidence_files`, `extracted_entities`, `timeline_events`, `evidence_relationships`, `integrity_records`, `generated_reports`) verifies `resource.user_id == current_user.id`.
   - PostgreSQL Row Level Security (RLS) enforces `auth.uid() = user_id` at the database layer as defense-in-depth.

2. **Upload & File-Handling Security**:
   - Client filenames and MIME headers are treated as untrusted.
   - Uploads are validated against an allowlist of extensions (`.jpg`, `.jpeg`, `.png`, `.pdf`, `.txt`, `.csv`), content magic bytes / UTF-8 structural checks, and `MAX_UPLOAD_SIZE_MB` limits.
   - Files are stored under randomized UUID object keys inside private storage (`evidence-files` bucket with `public = false` or local private directory).
   - Path traversal sequences (`..`, `/`, `\`) are stripped/rejected from storage keys and download headers (`Content-Disposition: attachment`).
   - Uploaded files are never executed or exposed via unauthenticated public URLs.

3. **Defensive URL, CORS, and Storage Normalization**:
   - Base service URLs (`SUPABASE_URL`, `VITE_API_BASE_URL`) extract strictly the root origin (`scheme://host[:port]`).
   - CORS origins strip trailing slashes and never throw unhandled errors on rejected origins (`allow_origins` exact normalized allowlist).
   - Storage bucket names and object keys are sanitized to eliminate accidental leading/trailing or double slashes.

4. **Secrets & Logging Hygiene**:
   - `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `APP_SECRET_KEY`, and `DATABASE_URL` live exclusively in backend environment variables and are never shipped to `VITE_*` browser bundles.
   - Application logs record only metadata (case IDs, evidence IDs, status codes, durations) and never log raw evidence text, prompts, tokens, or credentials.
   - API error responses return safe, structured error codes without internal stack traces.

## Scope & Limitations of SHA-256 Integrity

- SakshyaSetu computes a SHA-256 digest at file intake and allows re-verification against the stored file bytes.
- A matching SHA-256 hash verifies **post-intake byte integrity** (that the stored file has not changed since intake). It does **not** certify that a file was authentic prior to upload or that statements inside screenshots/chats are truthful.
