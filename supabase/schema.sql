-- ============================================================================
-- Agenda do Barbeiro — Schema Supabase (PostgreSQL 17 + RLS + Storage)
-- Arquitetura Multi-Barbearia (Multi-Tenant) seguindo melhores práticas Supabase:
--   - Funções SECURITY DEFINER isoladas no schema privado `private`
--   - RLS habilitado em 100% das tabelas públicas com `(select auth.uid())`
--   - Isolamento rigoroso: Barbeiro nunca vê outro Barbeiro; Dono só vê suas lojas
--   - Storage com políticas SELECT + INSERT + UPDATE + DELETE para upsert seguro
-- ============================================================================

create extension if not exists "pgcrypto" with schema extensions;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- ----------------------------------------------------------------------------
-- 1. TIPOS ENUM
-- ----------------------------------------------------------------------------
do $$ begin
  create type public.user_role as enum ('master', 'owner', 'barber');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.access_status as enum (
    'pending',
    'active',
    'blocked_temp',
    'blocked_permanent'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.appointment_status as enum (
    'pending',
    'confirmed',
    'completed',
    'cancelled',
    'no_show'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.cash_type as enum ('income', 'expense');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.request_status as enum ('pending', 'approved', 'rejected');
exception when duplicate_object then null; end $$;

-- ----------------------------------------------------------------------------
-- 2. TABELAS PRINCIPAIS
-- ----------------------------------------------------------------------------

-- Perfis privados de usuários autenticados (Master, Dono, Barbeiro)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  identification_code text unique not null default ('USR-' || upper(substr(encode(extensions.gen_random_bytes(3), 'hex'), 1, 6))),
  role public.user_role not null default 'barber',
  full_name text not null,
  email text not null,
  phone text,
  avatar_url text,
  access_status public.access_status not null default 'pending',
  block_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Barbearias / Unidades (1 Dono pode ter N barbearias em cidades diferentes)
create table if not exists public.barbershops (
  id uuid primary key default gen_random_uuid(),
  identification_code text unique not null default ('BRB-' || upper(substr(encode(extensions.gen_random_bytes(3), 'hex'), 1, 6))),
  owner_id uuid not null references public.profiles(id) on delete restrict,
  slug text unique not null,
  name text not null,
  tagline text,
  address text not null,
  city text not null,
  phone_whatsapp text not null,
  email text,
  logo_url text,
  cover_url text,
  gallery_urls text[] not null default '{}',
  accent_color text not null default '#D4AD55',
  access_status public.access_status not null default 'pending',
  block_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Vínculo Barbeiro <-> Barbearia específica (contém apenas dados públicos de vitrine + agenda)
create table if not exists public.barbershop_barbers (
  id uuid primary key default gen_random_uuid(),
  barbershop_id uuid not null references public.barbershops(id) on delete cascade,
  barber_id uuid not null references public.profiles(id) on delete cascade,
  display_name text not null,
  avatar_url text,
  specialty text,
  -- 0=Dom, 1=Seg, 2=Ter, 3=Qua, 4=Qui, 5=Sex, 6=Sáb
  work_days smallint[] not null default '{2,3,4,5,6}',
  work_start time not null default '09:00',
  work_end time not null default '19:00',
  lunch_start time default '12:00',
  lunch_end time default '13:00',
  access_status public.access_status not null default 'pending',
  block_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (barbershop_id, barber_id)
);

-- Cortes e Serviços (isolados por barbearia)
create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  barbershop_id uuid not null references public.barbershops(id) on delete cascade,
  name text not null,
  description text,
  duration_minutes integer not null default 40 check (duration_minutes > 0),
  price_cents integer not null default 0 check (price_cents >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Clientes (isolados por barbearia)
create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  barbershop_id uuid not null references public.barbershops(id) on delete cascade,
  full_name text not null,
  phone_whatsapp text not null,
  email text,
  notes text,
  created_at timestamptz not null default now()
);

-- Agendamentos (isolados por barbearia e por barbeiro)
create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  barbershop_id uuid not null references public.barbershops(id) on delete cascade,
  barber_id uuid not null references public.profiles(id) on delete restrict,
  client_id uuid not null references public.clients(id) on delete restrict,
  service_id uuid not null references public.services(id) on delete restrict,
  scheduled_at timestamptz not null,
  duration_minutes integer not null default 40 check (duration_minutes > 0),
  price_cents integer not null default 0 check (price_cents >= 0),
  status public.appointment_status not null default 'confirmed',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Fluxo de Caixa — Entradas e Saídas (isolado por barbearia)
create table if not exists public.cash_transactions (
  id uuid primary key default gen_random_uuid(),
  barbershop_id uuid not null references public.barbershops(id) on delete cascade,
  appointment_id uuid references public.appointments(id) on delete set null,
  type public.cash_type not null,
  category text not null default 'Geral',
  description text not null,
  amount_cents integer not null check (amount_cents > 0),
  occurred_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Solicitações de Acesso vindas da página inicial
create table if not exists public.access_requests (
  id uuid primary key default gen_random_uuid(),
  protocol_code text unique not null,
  owner_name text not null,
  barbershop_name text not null,
  address text not null,
  email text not null,
  phone text not null,
  requested_barbers jsonb not null default '[]'::jsonb,
  status public.request_status not null default 'pending',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3. ÍNDICES (todas as FKs + filtros principais)
-- ----------------------------------------------------------------------------
create index if not exists idx_barbershops_owner on public.barbershops(owner_id);
create index if not exists idx_barbershops_status on public.barbershops(access_status);
create index if not exists idx_bb_shop on public.barbershop_barbers(barbershop_id);
create index if not exists idx_bb_barber on public.barbershop_barbers(barber_id);
create index if not exists idx_services_shop on public.services(barbershop_id);
create index if not exists idx_clients_shop on public.clients(barbershop_id);
create index if not exists idx_appointments_shop_date on public.appointments(barbershop_id, scheduled_at);
create index if not exists idx_appointments_barber_date on public.appointments(barber_id, scheduled_at);
create index if not exists idx_appointments_client on public.appointments(client_id);
create index if not exists idx_appointments_service on public.appointments(service_id);
create index if not exists idx_cash_shop_date on public.cash_transactions(barbershop_id, occurred_at);
create index if not exists idx_cash_appointment on public.cash_transactions(appointment_id);
create index if not exists idx_cash_created_by on public.cash_transactions(created_by);
create index if not exists idx_requests_status on public.access_requests(status, created_at desc);

-- ----------------------------------------------------------------------------
-- 4. FUNÇÕES AUXILIARES NO SCHEMA PRIVADO `private` (não expostas na Data API)
-- ----------------------------------------------------------------------------
create or replace function private.is_master()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'master'
      and p.access_status = 'active'
  );
$$;

create or replace function private.is_active_owner_of(shop_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.barbershops b
    join public.profiles p on p.id = b.owner_id
    where b.id = shop_id
      and b.owner_id = (select auth.uid())
      and b.access_status = 'active'
      and p.role = 'owner'
      and p.access_status = 'active'
  );
$$;

create or replace function private.is_active_barber_in(shop_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.barbershop_barbers bb
    join public.barbershops b on b.id = bb.barbershop_id
    join public.profiles p on p.id = bb.barber_id
    where bb.barbershop_id = shop_id
      and bb.barber_id = (select auth.uid())
      and bb.access_status = 'active'
      and b.access_status = 'active'
      and p.access_status = 'active'
  );
$$;

create or replace function private.is_owner_of_barber(target_barber_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.barbershop_barbers bb
    join public.barbershops b on b.id = bb.barbershop_id
    join public.profiles p on p.id = b.owner_id
    where bb.barber_id = target_barber_id
      and b.owner_id = (select auth.uid())
      and b.access_status = 'active'
      and p.role = 'owner'
      and p.access_status = 'active'
  );
$$;

-- Trigger de updated_at
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Triggers de proteção: impede não-masters de alterarem role/access_status/block_reason
create or replace function private.guard_profile_privileged_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_master() then
    new.role := old.role;
    new.access_status := old.access_status;
    new.block_reason := old.block_reason;
    new.identification_code := old.identification_code;
  end if;
  return new;
end;
$$;

create or replace function private.guard_barbershop_privileged_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_master() then
    new.owner_id := old.owner_id;
    new.access_status := old.access_status;
    new.block_reason := old.block_reason;
    new.identification_code := old.identification_code;
  end if;
  return new;
end;
$$;

create or replace function private.guard_bb_privileged_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_master() then
    new.barbershop_id := old.barbershop_id;
    new.barber_id := old.barber_id;
    new.access_status := old.access_status;
    new.block_reason := old.block_reason;
  end if;
  return new;
end;
$$;

revoke all on function private.is_master() from public;
revoke all on function private.is_active_owner_of(uuid) from public;
revoke all on function private.is_active_barber_in(uuid) from public;
revoke all on function private.is_owner_of_barber(uuid) from public;
grant execute on function private.is_master() to authenticated;
grant execute on function private.is_active_owner_of(uuid) to authenticated;
grant execute on function private.is_active_barber_in(uuid) to authenticated;
grant execute on function private.is_owner_of_barber(uuid) to authenticated;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();

drop trigger if exists trg_profiles_guard on public.profiles;
create trigger trg_profiles_guard before update on public.profiles
  for each row execute function private.guard_profile_privileged_columns();

drop trigger if exists trg_barbershops_updated_at on public.barbershops;
create trigger trg_barbershops_updated_at before update on public.barbershops
  for each row execute function private.set_updated_at();

drop trigger if exists trg_barbershops_guard on public.barbershops;
create trigger trg_barbershops_guard before update on public.barbershops
  for each row execute function private.guard_barbershop_privileged_columns();

drop trigger if exists trg_bb_updated_at on public.barbershop_barbers;
create trigger trg_bb_updated_at before update on public.barbershop_barbers
  for each row execute function private.set_updated_at();

drop trigger if exists trg_bb_guard on public.barbershop_barbers;
create trigger trg_bb_guard before update on public.barbershop_barbers
  for each row execute function private.guard_bb_privileged_columns();

drop trigger if exists trg_appointments_updated_at on public.appointments;
create trigger trg_appointments_updated_at before update on public.appointments
  for each row execute function private.set_updated_at();

drop trigger if exists trg_requests_updated_at on public.access_requests;
create trigger trg_requests_updated_at before update on public.access_requests
  for each row execute function private.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. PERMISSÕES EXPLÍCITAS NA DATA API + ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.barbershops enable row level security;
alter table public.barbershop_barbers enable row level security;
alter table public.services enable row level security;
alter table public.clients enable row level security;
alter table public.appointments enable row level security;
alter table public.cash_transactions enable row level security;
alter table public.access_requests enable row level security;

-- Permissões de tabela (RLS controla quais linhas cada perfil acessa)
grant select on public.barbershops, public.barbershop_barbers, public.services to anon;
grant insert on public.access_requests to anon;
grant select, insert, update, delete on
  public.profiles,
  public.barbershops,
  public.barbershop_barbers,
  public.services,
  public.clients,
  public.appointments,
  public.cash_transactions,
  public.access_requests
to authenticated;

-- PROFILES (nunca acessível a anon)
create policy "profiles_select_auth"
  on public.profiles for select
  to authenticated
  using (
    private.is_master()
    or id = (select auth.uid())
    or private.is_owner_of_barber(id)
  );

create policy "profiles_insert_master"
  on public.profiles for insert
  to authenticated
  with check (private.is_master());

create policy "profiles_update_auth"
  on public.profiles for update
  to authenticated
  using (
    private.is_master()
    or (id = (select auth.uid()) and access_status = 'active')
  )
  with check (
    private.is_master()
    or (id = (select auth.uid()) and access_status = 'active')
  );

create policy "profiles_delete_master"
  on public.profiles for delete
  to authenticated
  using (private.is_master());

-- BARBERSHOPS
create policy "barbershops_select_anon"
  on public.barbershops for select
  to anon
  using (access_status = 'active');

create policy "barbershops_select_auth"
  on public.barbershops for select
  to authenticated
  using (
    access_status = 'active'
    or owner_id = (select auth.uid())
    or private.is_master()
  );

create policy "barbershops_insert_master"
  on public.barbershops for insert
  to authenticated
  with check (private.is_master());

create policy "barbershops_update_auth"
  on public.barbershops for update
  to authenticated
  using (private.is_master() or private.is_active_owner_of(id))
  with check (private.is_master() or private.is_active_owner_of(id));

create policy "barbershops_delete_master"
  on public.barbershops for delete
  to authenticated
  using (private.is_master());

-- BARBERSHOP_BARBERS
create policy "bb_select_anon"
  on public.barbershop_barbers for select
  to anon
  using (
    access_status = 'active'
    and exists (
      select 1 from public.barbershops b
      where b.id = barbershop_barbers.barbershop_id
        and b.access_status = 'active'
    )
  );

create policy "bb_select_auth"
  on public.barbershop_barbers for select
  to authenticated
  using (
    private.is_master()
    or barber_id = (select auth.uid())
    or private.is_active_owner_of(barbershop_id)
    or (
      access_status = 'active'
      and exists (
        select 1 from public.barbershops b
        where b.id = barbershop_barbers.barbershop_id
          and b.access_status = 'active'
      )
    )
  );

create policy "bb_insert_master"
  on public.barbershop_barbers for insert
  to authenticated
  with check (private.is_master());

create policy "bb_update_auth"
  on public.barbershop_barbers for update
  to authenticated
  using (
    private.is_master()
    or private.is_active_owner_of(barbershop_id)
    or (barber_id = (select auth.uid()) and private.is_active_barber_in(barbershop_id))
  )
  with check (
    private.is_master()
    or private.is_active_owner_of(barbershop_id)
    or (barber_id = (select auth.uid()) and private.is_active_barber_in(barbershop_id))
  );

create policy "bb_delete_master"
  on public.barbershop_barbers for delete
  to authenticated
  using (private.is_master());

-- SERVICES
create policy "services_select_anon"
  on public.services for select
  to anon
  using (
    active = true
    and exists (
      select 1 from public.barbershops b
      where b.id = services.barbershop_id and b.access_status = 'active'
    )
  );

create policy "services_select_auth"
  on public.services for select
  to authenticated
  using (
    private.is_master()
    or private.is_active_owner_of(barbershop_id)
    or (
      active = true
      and exists (
        select 1 from public.barbershops b
        where b.id = services.barbershop_id and b.access_status = 'active'
      )
    )
  );

create policy "services_insert_auth"
  on public.services for insert
  to authenticated
  with check (private.is_master() or private.is_active_owner_of(barbershop_id));

create policy "services_update_auth"
  on public.services for update
  to authenticated
  using (private.is_master() or private.is_active_owner_of(barbershop_id))
  with check (private.is_master() or private.is_active_owner_of(barbershop_id));

create policy "services_delete_auth"
  on public.services for delete
  to authenticated
  using (private.is_master() or private.is_active_owner_of(barbershop_id));

-- CLIENTS
create policy "clients_select_auth"
  on public.clients for select
  to authenticated
  using (
    private.is_master()
    or private.is_active_owner_of(barbershop_id)
    or exists (
      select 1 from public.appointments a
      where a.client_id = clients.id
        and a.barber_id = (select auth.uid())
        and private.is_active_barber_in(a.barbershop_id)
    )
  );

create policy "clients_insert_auth"
  on public.clients for insert
  to authenticated
  with check (private.is_master() or private.is_active_owner_of(barbershop_id));

create policy "clients_update_auth"
  on public.clients for update
  to authenticated
  using (private.is_master() or private.is_active_owner_of(barbershop_id))
  with check (private.is_master() or private.is_active_owner_of(barbershop_id));

create policy "clients_delete_auth"
  on public.clients for delete
  to authenticated
  using (private.is_master() or private.is_active_owner_of(barbershop_id));

-- APPOINTMENTS (barbeiro vê/atualiza somente onde barber_id = auth.uid())
create policy "appointments_select_auth"
  on public.appointments for select
  to authenticated
  using (
    private.is_master()
    or private.is_active_owner_of(barbershop_id)
    or (barber_id = (select auth.uid()) and private.is_active_barber_in(barbershop_id))
  );

create policy "appointments_insert_auth"
  on public.appointments for insert
  to authenticated
  with check (
    private.is_master()
    or private.is_active_owner_of(barbershop_id)
    or (barber_id = (select auth.uid()) and private.is_active_barber_in(barbershop_id))
  );

create policy "appointments_update_auth"
  on public.appointments for update
  to authenticated
  using (
    private.is_master()
    or private.is_active_owner_of(barbershop_id)
    or (barber_id = (select auth.uid()) and private.is_active_barber_in(barbershop_id))
  )
  with check (
    private.is_master()
    or private.is_active_owner_of(barbershop_id)
    or (barber_id = (select auth.uid()) and private.is_active_barber_in(barbershop_id))
  );

create policy "appointments_delete_auth"
  on public.appointments for delete
  to authenticated
  using (private.is_master() or private.is_active_owner_of(barbershop_id));

-- CASH_TRANSACTIONS (somente Dono da unidade e Master)
create policy "cash_select_auth"
  on public.cash_transactions for select
  to authenticated
  using (private.is_master() or private.is_active_owner_of(barbershop_id));

create policy "cash_insert_auth"
  on public.cash_transactions for insert
  to authenticated
  with check (private.is_master() or private.is_active_owner_of(barbershop_id));

create policy "cash_update_auth"
  on public.cash_transactions for update
  to authenticated
  using (private.is_master() or private.is_active_owner_of(barbershop_id))
  with check (private.is_master() or private.is_active_owner_of(barbershop_id));

create policy "cash_delete_auth"
  on public.cash_transactions for delete
  to authenticated
  using (private.is_master() or private.is_active_owner_of(barbershop_id));

-- ACCESS_REQUESTS (público pode enviar; apenas Master lê/edita/exclui)
create policy "requests_insert_public"
  on public.access_requests for insert
  to anon, authenticated
  with check (
    status = 'pending'
    and length(trim(protocol_code)) > 0
    and length(trim(owner_name)) > 0
    and length(trim(barbershop_name)) > 0
    and length(trim(email)) > 0
    and length(trim(phone)) > 0
  );

create policy "requests_select_master"
  on public.access_requests for select
  to authenticated
  using (private.is_master());

create policy "requests_update_master"
  on public.access_requests for update
  to authenticated
  using (private.is_master())
  with check (private.is_master());

create policy "requests_delete_master"
  on public.access_requests for delete
  to authenticated
  using (private.is_master());

-- ----------------------------------------------------------------------------
-- 6. BUCKETS DE STORAGE (SELECT + INSERT + UPDATE + DELETE para upsert seguro)
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('barbershops', 'barbershops', true)
on conflict (id) do nothing;

create policy "avatars_public_select"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'avatars');

create policy "avatars_owner_insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "avatars_owner_update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "avatars_owner_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "barbershops_media_public_select"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'barbershops');

create policy "barbershops_media_owner_insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'barbershops'
    and (
      private.is_master()
      or (
        case
          when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          then private.is_active_owner_of(((storage.foldername(name))[1])::uuid)
          else false
        end
      )
    )
  );

create policy "barbershops_media_owner_update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'barbershops'
    and (
      private.is_master()
      or (
        case
          when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          then private.is_active_owner_of(((storage.foldername(name))[1])::uuid)
          else false
        end
      )
    )
  )
  with check (
    bucket_id = 'barbershops'
    and (
      private.is_master()
      or (
        case
          when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          then private.is_active_owner_of(((storage.foldername(name))[1])::uuid)
          else false
        end
      )
    )
  );

create policy "barbershops_media_owner_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'barbershops'
    and (
      private.is_master()
      or (
        case
          when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          then private.is_active_owner_of(((storage.foldername(name))[1])::uuid)
          else false
        end
      )
    )
  );
