# Beginner-Friendly Setup Guide

This guide walks through setting up SakshyaSetu step-by-step on a local machine.

## Credential Classification (Public vs. Private)

| Variable | Where Used | Classification | Where to Obtain |
| :--- | :--- | :--- | :--- |
| `VITE_SUPABASE_URL` | `frontend/.env` | Public (safe in browser with RLS) | Supabase -> Project Settings -> API -> Project URL |
| `VITE_SUPABASE_ANON_KEY` | `frontend/.env` | Public (safe in browser with RLS) | Supabase -> Project Settings -> API -> `anon` `public` key |
| `VITE_API_BASE_URL` | `frontend/.env` | Public | Local: `http://localhost:8000/api/v1` |
| `APP_SECRET_KEY` | `backend/.env` | **Private** (never expose) | Run `python -c "import secrets; print(secrets.token_urlsafe(32))"` |
| `DATABASE_URL` | `backend/.env` | **Private** (contains DB password) | Supabase -> Project Settings -> Database -> Connection String (URI) |
| `SUPABASE_SERVICE_ROLE_KEY` | `backend/.env` | **Private (Critical)** | Supabase -> Project Settings -> API -> `service_role` key |
| `SUPABASE_JWT_SECRET` | `backend/.env` | **Private** (optional if JWKS used) | Supabase -> Project Settings -> API -> JWT Secret |
| `GEMINI_API_KEY` | `backend/.env` | **Private** (optional) | Google AI Studio -> API Keys |

## Local Development Steps

1. **Create Supabase Project & Run Migrations**:
   - Create a project in Supabase.
   - Open **SQL Editor** and execute `supabase/migrations/001_initial_schema.sql` followed by `supabase/migrations/002_storage_and_rls.sql`.
   - Confirm the `evidence-files` bucket exists under **Storage** and is marked **Private** (not public).

2. **Configure Backend**:
   - Copy `backend/.env.example` to `backend/.env`.
   - Set `APP_SECRET_KEY`, `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`.
   - For local offline testing without a Supabase bucket, set `USE_LOCAL_PRIVATE_STORAGE=true`.

3. **Configure Frontend**:
   - Copy `frontend/.env.example` to `frontend/.env`.
   - Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.

4. **Optional Local Tesseract OCR**:
   - Deterministic text extraction works for `.txt`, `.csv`, and text-layer `.pdf` files without Tesseract.
   - To enable offline OCR on `.jpg`/`.png` screenshots and scanned PDFs, install **Tesseract OCR** and ensure `tesseract` is on `PATH`.
