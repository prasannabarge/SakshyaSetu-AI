# SakshyaSetu REST API Documentation

Base URL: `http://localhost:8000/api/v1`  
Interactive Swagger UI (development only): `http://localhost:8000/api/docs`

All endpoints except `GET /api/v1/health` require a valid Supabase Bearer JWT in the `Authorization` header:

```http
Authorization: Bearer <supabase_access_token>
```

Every case and evidence route verifies `case.user_id == current_user.id` and returns `403 Forbidden` if another user attempts access.

## Endpoints

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Service health, environment mode, AI configuration flag, storage mode |
| `GET` | `/api/v1/auth/me` | Authenticated user profile (`id`, `email`, `full_name`) |
| `GET` | `/api/v1/dashboard/summary` | Case counts, evidence breakdown, entity verification counts, recent activity |
| `GET` | `/api/v1/cases` | List user-owned cases (optional `status`, `search` query params) |
| `POST` | `/api/v1/cases` | Create a new case workspace (`ai_processing_enabled` defaults to `false`) |
| `GET` | `/api/v1/cases/{case_id}` | Fetch case details and counts |
| `PATCH` | `/api/v1/cases/{case_id}` | Update permitted case metadata and retention/AI opt-in settings |
| `DELETE` | `/api/v1/cases/{case_id}` | Delete case after `confirm_case_number` matches; removes private objects |
| `GET` | `/api/v1/cases/{case_id}/audit` | Retrieve case-scoped non-PII audit history |
| `GET` | `/api/v1/cases/{case_id}/evidence` | List uploaded evidence files for the case |
| `POST` | `/api/v1/cases/{case_id}/evidence` | Multipart upload (`file`, `evidence_category`, `run_ai`) |
| `GET` | `/api/v1/cases/{case_id}/evidence/{evidence_id}` | Inspect single evidence metadata and extracted text |
| `GET` | `/api/v1/cases/{case_id}/evidence/{evidence_id}/download` | Download stored file bytes privately (`attachment` disposition) |
| `POST` | `/api/v1/cases/{case_id}/evidence/{evidence_id}/reprocess` | Re-run extraction pipeline (`{ "use_ai": boolean }`) |
| `GET` | `/api/v1/cases/{case_id}/entities` | List extracted entities with filters (`entity_type`, `verification_status`, `search`) |
| `PATCH` | `/api/v1/cases/{case_id}/entities/{entity_id}` | Update investigator verification or resolution status |
| `POST` | `/api/v1/cases/{case_id}/entities/resolve` | Merge or keep separate candidate duplicate entities with audit reason |
| `POST` | `/api/v1/cases/{case_id}/correlate` | Refresh entity resolution and explainable relationship graph |
| `GET` | `/api/v1/cases/{case_id}/timeline` | Chronological timeline ordered `event_timestamp ASC NULLS LAST` |
| `PATCH` | `/api/v1/cases/{case_id}/timeline/{event_id}` | Update timeline event verification status |
| `GET` | `/api/v1/cases/{case_id}/graph` | Graph nodes, edges with `supporting_basis`, and NetworkX summary counts |
| `GET` | `/api/v1/cases/{case_id}/integrity` | List evidence SHA-256 digests and latest verification statuses |
| `POST` | `/api/v1/cases/{case_id}/integrity/{evidence_id}/verify` | Re-compute SHA-256 against stored bytes and log result |
| `GET` | `/api/v1/cases/{case_id}/reports` | List generated PDF reports |
| `POST` | `/api/v1/cases/{case_id}/reports` | Generate a structured ReportLab PDF dossier |
| `GET` | `/api/v1/cases/{case_id}/reports/{report_id}/download` | Authenticated PDF binary download |

## Error Response Structure

```json
{
  "error": {
    "code": "unsupported_file_type",
    "message": "Unsupported file type '.exe'. Allowed types: .csv, .jpeg, .jpg, .pdf, .png, .txt",
    "details": {}
  }
}
```
