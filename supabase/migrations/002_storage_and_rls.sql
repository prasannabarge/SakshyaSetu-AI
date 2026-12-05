-- SakshyaSetu Row Level Security (RLS) & Private Storage Bucket Policies

-- Automatically provision user_profiles row on Supabase Auth signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.user_profiles (id, email, full_name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Enable RLS across ALL application tables
alter table public.user_profiles enable row level security;
alter table public.cases enable row level security;
alter table public.evidence_files enable row level security;
alter table public.processing_jobs enable row level security;
alter table public.extracted_entities enable row level security;
alter table public.evidence_relationships enable row level security;
alter table public.timeline_events enable row level security;
alter table public.integrity_records enable row level security;
alter table public.audit_events enable row level security;
alter table public.generated_reports enable row level security;

-- Least-privilege user-owned RLS policies
create policy "Users can view own profile"
  on public.user_profiles for select
  using (auth.uid() = id);

create policy "Users can update own profile"
  on public.user_profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Users manage own cases"
  on public.cases for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own evidence files"
  on public.evidence_files for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own processing jobs"
  on public.processing_jobs for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own extracted entities"
  on public.extracted_entities for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own evidence relationships"
  on public.evidence_relationships for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own timeline events"
  on public.timeline_events for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own integrity records"
  on public.integrity_records for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users view own audit events"
  on public.audit_events for select
  using (auth.uid() = user_id);

create policy "Users insert own audit events"
  on public.audit_events for insert
  with check (auth.uid() = user_id);

create policy "Users manage own generated reports"
  on public.generated_reports for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Private storage bucket for evidence files (never public)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'evidence-files',
  'evidence-files',
  false,
  20971520,
  array[
    'image/jpeg',
    'image/png',
    'application/pdf',
    'text/plain',
    'text/csv',
    'application/csv'
  ]
)
on conflict (id) do update
  set public = false,
      file_size_limit = 20971520;

-- Storage objects are scoped to `<user_id>/<case_id>/...`
create policy "Users can read own private evidence objects"
  on storage.objects for select
  using (
    bucket_id = 'evidence-files'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users can upload own private evidence objects"
  on storage.objects for insert
  with check (
    bucket_id = 'evidence-files'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users can delete own private evidence objects"
  on storage.objects for delete
  using (
    bucket_id = 'evidence-files'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
