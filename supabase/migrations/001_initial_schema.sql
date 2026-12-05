-- SakshyaSetu Initial Relational Database Schema
-- Compatible with PostgreSQL 15+ / Supabase

create extension if not exists "pgcrypto";

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- 1. User profiles linked to Supabase auth.users
create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  organization text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create trigger trg_user_profiles_updated_at
  before update on public.user_profiles
  for each row execute function public.set_updated_at();

-- 2. Investigation cases
create table if not exists public.cases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  case_number text not null unique,
  title text not null check (char_length(trim(title)) >= 3 and char_length(title) <= 200),
  incident_type text not null check (
    incident_type in (
      'upi_fraud',
      'phishing',
      'impersonation',
      'investment_scam',
      'job_scam',
      'bank_fraud',
      'other'
    )
  ),
  description text,
  status text not null default 'open' check (status in ('open', 'in_review', 'archived', 'closed')),
  retention_policy text not null default 'standard_90d' check (
    retention_policy in ('standard_90d', 'extended_365d', 'manual_delete')
  ),
  ai_processing_enabled boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_cases_user_created on public.cases (user_id, created_at desc);
create index if not exists idx_cases_user_status on public.cases (user_id, status);

create trigger trg_cases_updated_at
  before update on public.cases
  for each row execute function public.set_updated_at();

-- 3. Uploaded evidence inventory
create table if not exists public.evidence_files (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  original_filename text not null,
  storage_key text not null unique,
  storage_provider text not null check (storage_provider in ('supabase', 'local_private')),
  file_extension text not null,
  mime_type text not null,
  byte_size bigint not null check (byte_size > 0),
  sha256_hash char(64) not null,
  evidence_category text not null check (
    evidence_category in (
      'whatsapp_chat',
      'sms',
      'email',
      'screenshot',
      'payment_receipt',
      'bank_statement',
      'pdf_document',
      'structured_csv',
      'other'
    )
  ),
  processing_status text not null default 'uploaded' check (
    processing_status in ('uploaded', 'processing', 'completed', 'partial', 'failed')
  ),
  ocr_status text not null default 'not_applicable' check (
    ocr_status in ('not_applicable', 'completed', 'unavailable', 'failed')
  ),
  extracted_text text,
  page_count integer,
  metadata_json jsonb not null default '{}'::jsonb,
  uploaded_at timestamptz not null default timezone('utc', now()),
  processed_at timestamptz
);

create index if not exists idx_evidence_case_uploaded on public.evidence_files (case_id, uploaded_at desc);
create index if not exists idx_evidence_user on public.evidence_files (user_id);
create index if not exists idx_evidence_sha256 on public.evidence_files (sha256_hash);

-- 4. Processing jobs
create table if not exists public.processing_jobs (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  evidence_id uuid references public.evidence_files(id) on delete cascade,
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  job_type text not null check (
    job_type in ('intake_extract', 'ai_enrich', 'correlate', 'report_generate')
  ),
  status text not null check (status in ('queued', 'running', 'completed', 'partial', 'failed')),
  ai_used boolean not null default false,
  ai_status text not null default 'not_requested' check (
    ai_status in ('not_requested', 'disabled_by_policy', 'unavailable', 'completed', 'failed')
  ),
  error_code text,
  error_message text,
  metrics_json jsonb not null default '{}'::jsonb,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_jobs_case_created on public.processing_jobs (case_id, created_at desc);
create index if not exists idx_jobs_evidence on public.processing_jobs (evidence_id);

-- 5. Extracted entities with full source traceability
create table if not exists public.extracted_entities (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  evidence_id uuid not null references public.evidence_files(id) on delete cascade,
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  entity_type text not null check (
    entity_type in (
      'phone',
      'upi_id',
      'transaction_id',
      'amount',
      'url',
      'email',
      'person_name',
      'bank_account',
      'ifsc',
      'date_ref',
      'message_ref'
    )
  ),
  raw_value text not null,
  normalized_value text not null,
  display_label text not null,
  source_reference text not null,
  source_snippet text not null,
  extraction_method text not null check (
    extraction_method in ('deterministic_rule', 'ocr_rule', 'gemini_ai', 'hybrid_verified')
  ),
  validation_status text not null check (
    validation_status in ('valid_format', 'unverified_format', 'ambiguous')
  ),
  confidence_basis text not null,
  model_confidence_label text not null default 'not_applicable' check (
    model_confidence_label in ('high', 'medium', 'low', 'not_applicable')
  ),
  human_verification_status text not null default 'pending' check (
    human_verification_status in ('pending', 'verified', 'needs_review', 'rejected')
  ),
  resolution_group_id uuid,
  resolution_status text not null default 'standalone' check (
    resolution_status in ('standalone', 'resolved_primary', 'resolved_duplicate', 'candidate_duplicate')
  ),
  resolution_reason text,
  metadata_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_entities_case_type on public.extracted_entities (case_id, entity_type);
create index if not exists idx_entities_evidence on public.extracted_entities (evidence_id);
create index if not exists idx_entities_case_norm on public.extracted_entities (case_id, normalized_value);
create index if not exists idx_entities_res_group on public.extracted_entities (resolution_group_id);

create trigger trg_entities_updated_at
  before update on public.extracted_entities
  for each row execute function public.set_updated_at();

-- 6. Explainable evidence relationships
create table if not exists public.evidence_relationships (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  evidence_id uuid not null references public.evidence_files(id) on delete cascade,
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  source_node_key text not null,
  source_node_type text not null,
  source_label text not null,
  target_node_key text not null,
  target_node_type text not null,
  target_label text not null,
  relationship_type text not null check (
    relationship_type in (
      'EXTRACTED_FROM',
      'CO_OCCURS_IN_MESSAGE',
      'CO_OCCURS_IN_ROW',
      'MENTIONS_PAYMENT_TARGET',
      'APPEARS_WITH_CONTACT',
      'CANDIDATE_MATCH'
    )
  ),
  source_reference text not null,
  supporting_basis text not null,
  confidence_basis text not null,
  verification_status text not null default 'pending' check (
    verification_status in ('pending', 'verified', 'needs_review', 'rejected')
  ),
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_relationships_case on public.evidence_relationships (case_id);
create index if not exists idx_relationships_evidence on public.evidence_relationships (evidence_id);

-- 7. Incident timeline events
create table if not exists public.timeline_events (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  evidence_id uuid not null references public.evidence_files(id) on delete cascade,
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  event_type text not null check (
    event_type in ('message', 'transaction', 'call_or_contact', 'document_event', 'intake', 'other')
  ),
  title text not null,
  description text not null,
  event_timestamp timestamptz,
  raw_timestamp_text text,
  timestamp_precision text not null check (timestamp_precision in ('explicit', 'contextual', 'unknown')),
  timestamp_source text not null,
  timezone_note text,
  has_ambiguity boolean not null default false,
  ambiguity_note text,
  source_reference text not null,
  confidence_basis text not null,
  verification_status text not null default 'pending' check (
    verification_status in ('pending', 'verified', 'needs_review', 'rejected')
  ),
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_timeline_case_order
  on public.timeline_events (case_id, event_timestamp asc nulls last, sort_order asc);
create index if not exists idx_timeline_evidence on public.timeline_events (evidence_id);

-- 8. File integrity verification records
create table if not exists public.integrity_records (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  evidence_id uuid not null references public.evidence_files(id) on delete cascade,
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  recorded_sha256 char(64) not null,
  verified_sha256 char(64) not null,
  verification_status text not null check (verification_status in ('matched', 'mismatch', 'storage_missing')),
  checked_by uuid not null references public.user_profiles(id) on delete cascade,
  checked_at timestamptz not null default timezone('utc', now()),
  notes text
);

create index if not exists idx_integrity_evidence_checked
  on public.integrity_records (evidence_id, checked_at desc);

-- 9. Audit log events (metadata only — never raw evidence or secrets)
create table if not exists public.audit_events (
  id uuid primary key default gen_random_uuid(),
  case_id uuid references public.cases(id) on delete set null,
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  action text not null,
  resource_type text not null,
  resource_id text not null,
  details_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_audit_user_created on public.audit_events (user_id, created_at desc);
create index if not exists idx_audit_case_created on public.audit_events (case_id, created_at desc);

-- 10. Generated PDF reports
create table if not exists public.generated_reports (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  report_title text not null,
  storage_key text not null unique,
  storage_provider text not null check (storage_provider in ('supabase', 'local_private')),
  sha256_hash char(64) not null,
  byte_size bigint not null check (byte_size > 0),
  summary_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_reports_case_created on public.generated_reports (case_id, created_at desc);
