-- Run this in Supabase Dashboard -> SQL Editor when you are ready
-- to store profiles, documents, and Q&A in Supabase Postgres with RLS.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '',
  role text not null default 'Full Stack Developer',
  bio text not null default 'I am a full stack developer responsible for building and scaling web/app and automations.',
  email text not null default '',
  website text not null default '',
  default_thank_you text not null default 'Thank you for taking out time to read this.',
  updated_at timestamptz not null default now()
);

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  slug text not null unique,
  title text not null,
  reason text not null default '',
  thank_you text not null default 'Thank you for taking out time to read this.',
  original_name text not null,
  file_type text not null,
  mime_type text not null,
  file_size integer not null default 0,
  stored_path text,
  html_content text not null,
  toc_json jsonb not null default '[]'::jsonb,
  word_count integer not null default 0,
  reading_time integer not null default 1,
  views integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents (id) on delete cascade,
  asker_name text not null default 'Anonymous Reader',
  asker_email text not null default '',
  question text not null,
  answer text not null default '',
  status text not null default 'pending' check (status in ('pending', 'answered')),
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  answered_at timestamptz
);

-- Enable Row Level Security on every table in public schema
alter table public.profiles enable row level security;
alter table public.documents enable row level security;
alter table public.questions enable row level security;

-- Profiles: owners can read/insert/update their own profile; public can read author cards
create policy "profiles_select_public"
  on public.profiles for select
  to anon, authenticated
  using (true);

create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Documents: public can read shared docs; only owners can create/update/delete
create policy "documents_select_public"
  on public.documents for select
  to anon, authenticated
  using (true);

create policy "documents_insert_own"
  on public.documents for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "documents_update_own"
  on public.documents for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "documents_delete_own"
  on public.documents for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Questions: anyone can submit a question; public can read only answered+public Q&A;
-- document owner can read/update/delete all questions on their own documents.
create policy "questions_insert_public"
  on public.questions for insert
  to anon, authenticated
  with check (status = 'pending' and answer = '');

create policy "questions_select_public_answered"
  on public.questions for select
  to anon, authenticated
  using (is_public = true and status = 'answered');

create policy "questions_select_owner"
  on public.questions for select
  to authenticated
  using (
    exists (
      select 1 from public.documents d
      where d.id = questions.document_id
        and d.user_id = (select auth.uid())
    )
  );

create policy "questions_update_owner"
  on public.questions for update
  to authenticated
  using (
    exists (
      select 1 from public.documents d
      where d.id = questions.document_id
        and d.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.documents d
      where d.id = questions.document_id
        and d.user_id = (select auth.uid())
    )
  );

create policy "questions_delete_owner"
  on public.questions for delete
  to authenticated
  using (
    exists (
      select 1 from public.documents d
      where d.id = questions.document_id
        and d.user_id = (select auth.uid())
    )
  );

