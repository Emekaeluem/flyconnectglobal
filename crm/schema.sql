-- Fly Connect CRM schema (version 1, single user).
-- Run once in the Supabase SQL editor for the project.

create table if not exists public.crm_contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  name text not null,
  company text,
  phone text,
  email text,
  preferred_channel text not null default 'whatsapp',
  source text,
  notes text
);

create table if not exists public.crm_deals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  contact_id uuid references public.crm_contacts(id) on delete set null,
  title text not null,
  value numeric(14,2) not null default 0,
  stage text not null default 'new'
    check (stage in ('new','discovery','proposal','negotiating','won','lost')),
  due_date date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.crm_activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  contact_id uuid not null references public.crm_contacts(id) on delete cascade,
  deal_id uuid references public.crm_deals(id) on delete set null,
  type text not null check (type in ('whatsapp','call','email','meeting','note')),
  direction text check (direction in ('in','out')),
  body text,
  occurred_at timestamptz not null default now()
);

create table if not exists public.crm_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  contact_id uuid references public.crm_contacts(id) on delete cascade,
  deal_id uuid references public.crm_deals(id) on delete cascade,
  title text not null,
  due_at timestamptz,
  done boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists crm_deals_stage_idx on public.crm_deals (user_id, stage);
create index if not exists crm_activities_contact_idx on public.crm_activities (contact_id, occurred_at desc);
create index if not exists crm_tasks_due_idx on public.crm_tasks (user_id, done, due_at);

-- Row-level security: each signed-in user sees and changes only their own rows.
alter table public.crm_contacts enable row level security;
alter table public.crm_deals enable row level security;
alter table public.crm_activities enable row level security;
alter table public.crm_tasks enable row level security;

do $$
declare t text;
begin
  foreach t in array array['crm_contacts','crm_deals','crm_activities','crm_tasks'] loop
    execute format('drop policy if exists own_rows on public.%I', t);
    execute format(
      'create policy own_rows on public.%I for all to authenticated
         using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;
