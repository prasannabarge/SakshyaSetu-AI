# SakshyaSetu

**AI-Powered Cyber Fraud Evidence Intelligence & Investigation Support System**  
*Connecting Digital Evidence, Reconstructing the Truth.*

---

## 1. Project Overview

**SakshyaSetu** is an investigation-support workspace built to help users, researchers, and analysts organize, analyze, correlate, and document scattered digital evidence from cyber fraud incidents.

> **Important Legal & Forensic Disclaimer**: SakshyaSetu is an evidence intelligence and investigation-support tool. It does **not** determine legal guilt, prove fraud automatically, label individuals or phone numbers criminal, or replace law enforcement or certified digital forensics examiners.

---

## 2. The Real-World Problem

People reporting or reviewing cyber fraud typically have evidence scattered across incompatible formats:

- Exported WhatsApp chat `.txt` files
- SMS messages and email records
- Payment screenshots and receipts (`.png`, `.jpg`, `.pdf`)
- Bank statements (`.csv`, `.pdf`)
- Phone numbers, UPI IDs, transaction UTR numbers, and phishing URLs

Connecting timestamps, repeated identifiers, and payment targets manually across dozens of files is error-prone and difficult to summarize clearly.

---

## 3. What SakshyaSetu Does

1. **Organizes Case Evidence**: Keeps files isolated per investigation case with private storage and strict user ownership.
2. **Extracts & Validates Identifiers**: Extracts phone numbers, UPI IDs, UTR/transaction IDs, monetary amounts, URLs, emails, bank accounts, IFSC codes, and names using deterministic rules, optional OCR, and optional opt-in Gemini AI.
3. **Preserves Source Traceability**: Links every extracted item back to its exact source file, line/row/page reference, and text excerpt.
4. **Detects Duplicates Transparently**: Links exact normalized matches and flags ambiguous matches (e.g., masked account `XXXX1234` vs `998877661234`) for human review instead of silently merging them.
5. **Reconstructs Incident Timelines**: Orders chronological events while strictly separating **explicit**, **contextual**, and **unknown** timestamps (never inventing missing dates).
6. **Builds Explainable Relationship Graphs**: Visualizes connections via `@xyflow/react` where every edge records its supporting source basis.
7. **Verifies Post-Intake File Integrity**: Computes SHA-256 hashes at upload and lets investigators re-verify stored bytes against recorded digests.
8. **Generates Structured PDF Reports**: Exports printable `ReportLab` PDF dossiers documenting evidence, entities, timelines, relationships, missing information, and limitations.

---

## 4. How the System Works

```
Upload (JPG/PNG/PDF/TXT/CSV)
   │
   ├─► Validation (Extension + Magic Bytes + Size Limit) & SHA-256 Digest
   ├─► Private Storage (Randomized UUID key; never public URL)
   ├─► Document Parsing & Optional OCR (PyMuPDF / CSV / Chat / Tesseract)
   ├─► Deterministic Extraction + Optional Opt-In Gemini Structured JSON
   ├─► Entity Normalization, Candidate Duplicate Detection & NetworkX Correlation
   └─► Interactive UI Workspace (Intelligence · Timeline · Graph · Integrity · PDF)
```

---

## 5. Main Features

- **Landing Page & Auth**: Enterprise-grade product overview, login, registration, and password recovery powered by Supabase Auth.
- **Dashboard & Case Management**: Real database metrics, processing breakdowns, case creation with retention policies, and per-case AI opt-in toggles.
- **Evidence Upload & Preview**: Drag-and-drop intake with progress bar, client + server signature checks, and authenticated preview/download.
- **Evidence Intelligence Workspace**: Filterable extracted entity inventory, inline verification (`Verify`, `Needs Review`, `Reject`), source snippet inspector, and candidate duplicate resolution (`Merge` / `Keep Separate`).
- **Chronological Timeline**: Separates dated events from undated records and highlights `DD/MM` vs `MM/DD` date ambiguities.
- **Interactive Relationship Graph**: Filterable `@xyflow/react` network view with zoom, pan, minimap, and edge-provenance inspector.
- **Integrity & Audit Workspace**: SHA-256 copy & live verification plus metadata-only audit log.
- **PDF Report Export**: Printable investigation-support report distinguishing verified facts from unverified or AI-suggested extractions.

---

## 6. Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, React Router, Axios, `@xyflow/react`, `recharts`, `lucide-react` |
| **Backend** | Python (3.11–3.13; tested on 3.13.5), FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic, `PyJWT[crypto]`, `httpx`, `NetworkX`, `ReportLab`, `PyMuPDF`, `Pillow`, `pytesseract` |
| **Database & Auth** | Supabase PostgreSQL (with Row Level Security), Supabase Private Storage, Supabase Auth |
| **AI & NLP** | Google Gemini API (`google-genai` official SDK) + deterministic Python regex, normalization, and correlation engine |
| **Testing & Lint** | `pytest`, `ruff`, `vitest`, `@testing-library/react`, `eslint`, TypeScript `tsc` |

---

## 7. Architecture Overview

Detailed technical diagrams and module notes are located in:
- [docs/architecture.md](docs/architecture.md)
- [docs/database-schema.md](docs/database-schema.md)
- [docs/security.md](docs/security.md)
- [docs/privacy.md](docs/privacy.md)
- [docs/research-methodology.md](docs/research-methodology.md)
- [docs/api-documentation.md](docs/api-documentation.md)

---

## 8. Repository Structure

```text
SakshyaSetu-AI/
├── frontend/                  # React + TypeScript + Vite SPA
│   ├── src/
│   │   ├── components/        # Reusable UI primitives, layouts, case modals
│   │   ├── contexts/          # Auth provider
│   │   ├── hooks/             # useAuth, useToast hooks
│   │   ├── pages/             # Landing, Auth, Dashboard, Cases, Intelligence, Timeline, Graph, Integrity, Reports
│   │   ├── routes/            # ProtectedRoute guard
│   │   ├── services/          # Supabase client, normalized Axios API client, typed API wrappers
│   │   ├── styles/            # Design system tokens (tokens.css)
│   │   ├── types/             # Shared domain & API interfaces
│   │   └── utils/             # Defensive URL/origin/storage sanitizers & formatters
│   ├── .env.example
│   └── package.json
├── backend/                   # FastAPI application & intelligence engine
│   ├── alembic/               # SQLAlchemy migration scripts
│   ├── app/
│   │   ├── api/v1/            # REST API routers
│   │   ├── core/              # Settings validation, JWT verification, logging redaction, errors
│   │   ├── db/                # SQLAlchemy session & engine builder
│   │   ├── middleware/        # Rate limiter
│   │   ├── models/            # ORM models mirroring Supabase schema
│   │   ├── repositories/      # Ownership-checked queries & audit logging
│   │   ├── schemas/           # Pydantic request/response schemas
│   │   └── services/          # AI, extraction, normalization, correlation, integrity, reports, evaluation
│   ├── tests/                 # Unit, integration, security tests + synthetic dataset
│   ├── .env.example
│   ├── pyproject.toml
│   └── requirements.txt
├── supabase/migrations/       # PostgreSQL schema, RLS policies, private storage bucket SQL
├── docs/                      # Architecture, security, privacy, API, setup, research docs
├── scripts/                   # Evaluation benchmark script
├── .github/workflows/ci.yml   # Automated CI linting & testing
├── CONTRIBUTING.md
└── .gitignore
```

---

## 9. Prerequisites (Beginner Explanation)

Before starting, install these free tools on your computer:

1. **Python (3.11, 3.12, or 3.13)** — runs the FastAPI backend server. Check by opening a terminal (Command Prompt or PowerShell on Windows, Terminal on macOS/Linux) and typing `python --version`.
2. **Node.js (v20 LTS or newer)** — runs the React frontend development server (`npm` comes bundled with Node.js). Check with `node --version`.
3. **Git** — tracks code versions. Check with `git --version`.
4. **A free Supabase account** (https://supabase.com) — provides your PostgreSQL database, user login system, and private file storage.
5. *(Optional)* **Google AI Studio API Key** (https://aistudio.google.com) — only needed if you want to enable optional Gemini AI extraction.
6. *(Optional)* **Tesseract OCR** — only needed if you want offline OCR text extraction on `.png`/`.jpg` screenshots without using Gemini AI.

> **What is a terminal?** It is the text command window on your computer (e.g., PowerShell on Windows or Terminal on macOS). Whenever instructions tell you to "run a command in `backend/`", move into that folder first with `cd backend`.

---

## 10. Step-by-Step Setup Instructions

### Step A: Clone or Open the Repository

- **Directory**: Your coding projects folder

```bash
git clone https://github.com/prasannabarge/SakshyaSetu-AI.git
cd SakshyaSetu-AI
```

### Step B: Supabase Setup (Database, Auth, and Private Storage)

1. Sign in to [Supabase](https://supabase.com) and click **New Project**.
2. Open **SQL Editor** in your Supabase dashboard.
3. Copy the entire contents of [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql) and click **Run** to create all tables and indexes.
4. Next, copy [`supabase/migrations/002_storage_and_rls.sql`](supabase/migrations/002_storage_and_rls.sql) and click **Run** to enable Row Level Security (`auth.uid() = user_id`) and create the private `evidence-files` bucket.
5. In Supabase, go to **Project Settings → API** and note:
   - **Project URL** (`https://<your-ref>.supabase.co`)
   - **`anon` `public` key** (safe for frontend browser use when RLS is enabled)
   - **`service_role` key** (**SECRET — backend only! Never paste into `frontend/.env`**)
   - **JWT Secret** (under **JWT Settings**, optional if using JWKS asymmetric verification)
6. Go to **Project Settings → Database → Connection String (URI)** to get your PostgreSQL `DATABASE_URL` (replace `[YOUR-PASSWORD]` with your database password, and use the `postgresql+psycopg://...` prefix for SQLAlchemy).

### Step C: Backend Setup

> **What is a virtual environment (`.venv`)?** It is an isolated Python folder inside `backend/` so project packages do not conflict with other Python software on your computer.

- **Directory**: `backend/`

On **Windows (PowerShell)**:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
```

On **macOS / Linux**:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt
cp .env.example .env
```

Open `backend/.env` in any text editor and fill in your values:

- Generate `APP_SECRET_KEY` safely with:
  ```bash
  python -c "import secrets; print(secrets.token_urlsafe(32))"
  ```
- Set `DATABASE_URL` (for local quick testing without Postgres you can temporarily use `sqlite:///./local_dev.db`, or use your Supabase `postgresql+psycopg://...` connection string).
- Set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `SUPABASE_JWT_SECRET` (if using HS256).
- For local testing without a remote Supabase Storage bucket, set `USE_LOCAL_PRIVATE_STORAGE=true` (must be `false` in `production`).
- *(Optional)* Set `GEMINI_API_KEY` from Google AI Studio if you plan to test opt-in AI extraction.

### Step D: Frontend Setup

- **Directory**: `frontend/`

```bash
cd frontend
npm install
cp .env.example .env
```
*(On Windows PowerShell, use `Copy-Item .env.example .env` and `npm.cmd install` if `npm.ps1` script execution is restricted.)*

Open `frontend/.env` and set:

```env
VITE_API_BASE_URL=http://localhost:8000/api/v1
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-public-key
```

> **Security Rule**: Never place `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, or database passwords inside `frontend/.env`. Any variable starting with `VITE_` is embedded in browser JavaScript.

---

## 11. Running the Application

Open **two terminal windows**:

**Terminal 1 — Backend API (`backend/`):**

```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```
*(macOS/Linux: `uvicorn app.main:app --reload --port 8000` inside activated `.venv`)*

Verify health check at `http://localhost:8000/api/v1/health`.

**Terminal 2 — Frontend App (`frontend/`):**

```bash
cd frontend
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## 12. Running Tests & Linting

### Backend (`backend/`)

```powershell
cd backend
.\.venv\Scripts\python.exe -m ruff check .
.\.venv\Scripts\python.exe -m pytest -v
```

### Frontend (`frontend/`)

```bash
cd frontend
npm run lint
npm run build
npm test
```

### Synthetic NLP Evaluation Benchmark (repository root)

```powershell
backend\.venv\Scripts\python.exe scripts\run_evaluation.py
```

---

## 13. Security & Privacy Practices

- **Row Level Security + Ownership Checks**: Every resource is scoped to `user_id` at both FastAPI (`get_owned_case`) and PostgreSQL RLS layers.
- **Upload Defense**: Files are validated by extension allowlist, size limit (`MAX_UPLOAD_SIZE_MB`), magic-byte / image / PDF structural checks, randomized UUID keys, and non-public storage.
- **Defensive URL & CORS Handling**: Base URLs extract root origins strictly; CORS normalizes origins and rejects unlisted origins cleanly without HTTP 500 errors.
- **Metadata-Only Logging**: Application logs and `audit_events` redact credentials, tokens, and raw evidence excerpts.
- **AI Opt-In Privacy**: External Gemini extraction is off by default (`ai_processing_enabled = false`) per case. See [docs/privacy.md](docs/privacy.md) and [docs/security.md](docs/security.md).

---

## 14. Research Methodology & Measured Evaluation

On the 5-sample synthetic benchmark (`backend/tests/synthetic_eval_dataset.json`, 100% synthetic fictional data):

- **Precision**: `1.0000`
- **Recall**: `0.9630`
- **F1 Score**: `0.9811`
- **Normalization Accuracy**: `1.0000`
- **Timeline Ordering Accuracy**: `1.0000`
- **Relationship Correctness**: `1.0000`
- **Duplicate Detection Accuracy**: `1.0000`
- **Average Processing Time**: `2.284 ms` per sample (`0.0000` failure rate)

See [docs/research-methodology.md](docs/research-methodology.md) for analysis.

---

## 15. Known Limitations

1. **Image OCR Dependency**: Local offline OCR on `.jpg`/`.png`/scanned `.pdf` files requires the system **Tesseract OCR** binary (`tesseract` on PATH) unless opt-in Gemini multimodal extraction is enabled. When neither is active, image uploads complete with `ocr_status: "unavailable"` and `processing_status: "partial"`.
2. **Header-Prefixed Email Senders**: Deterministic regex rules may miss multi-colon sender headers such as `From: Billing Portal:` (observed in synthetic evaluation recall `0.9630`).
3. **SHA-256 Scope**: SHA-256 proves post-intake byte integrity only; it does not certify pre-upload authenticity.
4. **Rate Limiter Scope**: The built-in sliding-window rate limiter stores counters in process memory (suitable for single-instance deployment; use Redis/API gateway rate limiting for multi-worker horizontal scaling).

---

## 16. Troubleshooting

| Error / Symptom | Likely Cause | Fix |
| :--- | :--- | :--- |
| `Settings` validation error on backend startup | Missing `APP_SECRET_KEY` or `DATABASE_URL` in `backend/.env` | Copy `backend/.env.example` to `backend/.env` and set all required variables |
| `npm.ps1 cannot be loaded because running scripts is disabled` (Windows) | PowerShell execution policy blocks `.ps1` shims | Run `npm.cmd install` / `npm.cmd run dev` instead of `npm` |
| Auth warning banner on Login page | `VITE_SUPABASE_URL` or `VITE_SUPABASE_ANON_KEY` missing | Add public Supabase URL & anon key to `frontend/.env` and restart Vite |
| `ocr_status: unavailable` on PNG/JPG upload | Tesseract binary not installed and AI opt-in off | Install Tesseract OCR on PATH or enable case AI opt-in with `GEMINI_API_KEY` |
| `401 Unauthorized` on API calls | Expired Supabase session or mismatched `SUPABASE_JWT_SECRET` | Sign in again or verify `SUPABASE_URL` / `SUPABASE_JWT_SECRET` in `backend/.env` |

---

## 17. Contributing & Licensing

- See [CONTRIBUTING.md](CONTRIBUTING.md) for engineering standards, commit conventions, and pre-commit security checks.
- **Licensing Notice**: `PyMuPDF` (`fitz`) is used for PDF parsing and is licensed under **AGPL-3.0** unless covered by a commercial license. Choose and add the repository `LICENSE` file once your intended distribution license is finalized.
