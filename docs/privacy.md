# Privacy & AI Data Handling Policy

## 1. Local-First Deterministic Processing by Default

- Every newly created case sets `ai_processing_enabled = false` by default.
- Evidence intake, SHA-256 hashing, text parsing (TXT, WhatsApp exports, CSV, PDF), regex/rule-based entity extraction, entity normalization, duplicate detection, timeline reconstruction, and relationship graph building execute **100% locally** on the backend without contacting any external AI API.

## 2. Explicit Opt-In for External AI Processing (Google Gemini)

- External AI extraction (`google-genai`) is invoked **only** when:
  1. `GEMINI_API_KEY` is configured on the backend, **and**
  2. The investigator explicitly enables AI processing for the case or invokes AI-assisted extraction with informed consent.
- **What is sent when enabled**: Extracted text or image bytes of the selected evidence item, accompanied by a strict JSON Schema instruction requesting structured entity and event extraction.
- **What is NOT sent or logged**: User credentials, other cases' data, and system secrets are never transmitted. Prompts and raw evidence payloads are never written to application logs.

## 3. Safe Failure & No Fabricated Outputs

- If Gemini is not configured, disabled by case policy, rate-limited, or returns invalid JSON, SakshyaSetu records the exact status (`disabled_by_policy`, `unavailable`, or `failed`) in `processing_jobs` and retains deterministic rule-based extractions. It never substitutes fake AI outputs.

## 4. Development & Demonstration Data

- All test fixtures, sample datasets, and synthetic evaluation cases in this repository use completely fictional phone numbers (`+91-90000-00001` range), synthetic `@exampleupi` handles, and RFC 2606 `.example` domains. Do not commit real victim or suspect evidence.
