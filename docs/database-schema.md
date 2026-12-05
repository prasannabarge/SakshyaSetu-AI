# Database Schema Reference

The canonical relational schema is defined in [001_initial_schema.sql](../supabase/migrations/001_initial_schema.sql) and [002_storage_and_rls.sql](../supabase/migrations/002_storage_and_rls.sql), and mirrored by SQLAlchemy ORM models in `backend/app/models/`.

## Tables Overview

| Table | Purpose | Ownership / Key Constraints |
| :--- | :--- | :--- |
| `user_profiles` | Investigator profile linked to `auth.users(id)` | PK `id`, `auth.uid() = id` |
| `cases` | Cyber fraud investigation workspace | PK `id`, FK `user_id`, unique `case_number`, `ai_processing_enabled` |
| `evidence_files` | Intake metadata, SHA-256 hash, storage key, extracted text | PK `id`, FK `case_id`, FK `user_id`, unique `storage_key`, `byte_size > 0` |
| `processing_jobs` | Extraction, AI enrichment, correlation, and report job records | PK `id`, FK `case_id`, nullable FK `evidence_id` |
| `extracted_entities` | Normalized entities with source snippet, method, and verification state | PK `id`, FK `case_id`, FK `evidence_id`, `resolution_group_id` |
| `evidence_relationships` | Explainable edges between evidence files and entities | PK `id`, FK `case_id`, FK `evidence_id`, `supporting_basis` |
| `timeline_events` | Chronological events with explicit/contextual/unknown precision | PK `id`, FK `case_id`, FK `evidence_id`, nullable `event_timestamp` |
| `integrity_records` | SHA-256 comparison history (`matched`, `mismatch`, `storage_missing`) | PK `id`, FK `case_id`, FK `evidence_id` |
| `audit_events` | Non-PII operational audit trail | PK `id`, nullable FK `case_id` (`ON DELETE SET NULL`), FK `user_id` |
| `generated_reports` | Generated PDF investigation reports and their SHA-256 hashes | PK `id`, FK `case_id`, unique `storage_key` |

## Retention & Deletion Behavior

- Deleting a `case` cascades to `evidence_files`, `processing_jobs`, `extracted_entities`, `evidence_relationships`, `timeline_events`, `integrity_records`, and `generated_reports`.
- `audit_events.case_id` uses `ON DELETE SET NULL` so deletion operations remain auditable for the owning user without holding deleted evidence payloads.
- Storage objects in `evidence-files` follow `<user_id>/<case_id>/<uuid>.<ext>` and are cleaned up on case or evidence deletion.
