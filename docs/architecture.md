# SakshyaSetu System Architecture

**SakshyaSetu** (*Connecting Digital Evidence, Reconstructing the Truth*) is an AI-powered cyber fraud evidence intelligence and investigation-support platform.

> **Important Scope Statement**: SakshyaSetu is an evidence organization, correlation, and investigation-support workspace. It does **not** determine legal guilt, prove criminal attribution, or replace law enforcement or certified digital forensics examiners.

## High-Level Architecture

```
+-----------------------------------+       HTTPS / Bearer JWT       +------------------------------------+
|        React + Vite SPA           | -----------------------------> |         FastAPI Backend            |
|  TypeScript · Tailwind · React    |                                |  Pydantic v2 · SQLAlchemy ·        |
|  Router · @xyflow/react · Recharts| <----------------------------- |  NetworkX · ReportLab · PyMuPDF    |
+-----------------------------------+        JSON / PDF Stream       +------------------------------------+
         |                                                                     |              |
         | Supabase Auth (PKCE/JWT)                                            | SQLAlchemy   | google-genai
         v                                                                     v              v
+-----------------------------------+                                +-------------------+  +--------------+
|          Supabase Auth            |                                | Supabase Postgres |  | Google       |
+-----------------------------------+                                | & Private Storage |  | Gemini API   |
                                                                     +-------------------+  +--------------+
```

## Core Subsystems

1. **Frontend Workspace (`frontend/`)**:
   - **Design System**: Minimal, high-trust enterprise UI tokens (`tokens.css`, `tailwind.config.ts`) inspired by Vercel, Stripe, Linear, and Microsoft accessibility standards.
   - **Auth & Routing**: Supabase Auth integration with protected workspace routes (`/app/*`), centralized Axios API client with origin normalization and token injection, and React error boundaries.
   - **Investigation Modules**: Dashboard, Case Management, Evidence Upload, Evidence Intelligence Workspace, Incident Timeline, Interactive `@xyflow/react` Evidence Relationship Graph, Integrity & Audit Workspace, and PDF Report Generator.

2. **Backend API & Services (`backend/app/`)**:
   - **Configuration (`core/config.py`)**: Startup validation of environment variables, defensive URL root-origin extraction, and normalized CORS allowlist.
   - **Security & Auth (`core/security.py`, `middleware/`)**: Supabase JWT verification (JWKS ES256/RS256 and HS256), case-level ownership enforcement, request rate limiting, security headers, and non-sensitive structured logging.
   - **Evidence Intake (`services/extraction/`)**: Magic-byte + MIME + extension validation, randomized storage keys, SHA-256 hashing (`hashlib`), text extraction for TXT/WhatsApp/CSV/PDF (`PyMuPDF`), and optional local OCR (`pytesseract`) or authorized multimodal OCR.
   - **Intelligence Engine (`services/normalization/`, `services/correlation/`, `services/timeline/`, `services/graph/`)**:
     - Deterministic entity extractors and validators (phones, UPI IDs, transaction IDs, amounts, URLs, emails, bank accounts, IFSC, dates).
     - Optional `google-genai` structured JSON extraction behind an explicit case opt-in policy (`ai_processing_enabled`).
     - Transparent entity normalization & candidate-duplicate detection (never silently merging ambiguous entities).
     - Explainable `NetworkX` co-occurrence graph where every edge records `evidence_id`, `source_reference`, and `supporting_basis`.
     - Deterministic timeline reconstruction strictly separating `explicit`, `contextual`, and `unknown` timestamps without fabricating dates.
   - **Integrity & Reporting (`services/integrity/`, `services/reports/`)**: Live SHA-256 re-verification against stored objects and `ReportLab` structured investigation-support PDF generation.

3. **Database & Storage (`supabase/migrations/`)**:
   - Normalized PostgreSQL schema with foreign keys, check constraints, indexes, and strict `auth.uid() = user_id` Row Level Security (RLS) across every table and private storage bucket (`evidence-files`).

## Licensing Note (PyMuPDF)

`PyMuPDF` (`fitz`) is included for PDF text and page extraction. `PyMuPDF` is licensed under **AGPL-3.0** unless a separate commercial license is obtained from Artifex Software. Project maintainers should choose the final repository `LICENSE` accordingly before public distribution.
