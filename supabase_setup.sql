-- =============================================================================
-- AutoCaja — Configuración Inicial para Supabase (100% Gratis)
-- Pegá todo este archivo en Supabase -> SQL Editor -> New query -> Run
-- =============================================================================

create table if not exists public.ac_users (
  id text primary key,
  name text not null,
  initials text not null,
  color text not null,
  pin_hash text
);

create table if not exists public.ac_boxes (
  id text primary key,
  name text not null,
  type text not null,
  color text not null,
  created_by text,
  created_at timestamptz not null default now(),
  updated_by text,
  updated_at timestamptz not null default now()
);

create table if not exists public.ac_categories (
  id text primary key,
  group_key text not null,
  name text not null,
  created_by text,
  created_at timestamptz not null default now(),
  unique (group_key, name)
);

create table if not exists public.ac_vehicles (
  id text primary key,
  status text not null default 'disponible',
  brand text not null,
  model text not null,
  version text default '',
  year integer,
  km integer default 0,
  plate text default '',
  type text default 'Auto',
  color text default '',
  fuel text default 'Nafta',
  transmission text default 'Manual',
  doors text default '5',
  engine_number text default '',
  chassis_number text default '',
  purchase_date text,
  purchase_price numeric not null default 0,
  seller_name text default '',
  seller_phone text default '',
  suggested_price numeric not null default 0,
  usd_ref numeric not null default 0,
  docs_json jsonb not null default '{}'::jsonb,
  notes text default '',
  sale_date text,
  sale_price numeric,
  buyer_name text,
  buyer_dni text,
  buyer_phone text,
  sale_notes text,
  created_by text,
  created_at timestamptz not null default now(),
  updated_by text,
  updated_at timestamptz not null default now()
);

create table if not exists public.ac_vehicle_photos (
  id text primary key,
  vehicle_id text not null references public.ac_vehicles(id) on delete cascade,
  storage_path text not null,
  public_url text not null,
  original_name text default '',
  sort_order integer not null default 0,
  created_by text,
  created_at timestamptz not null default now()
);

create table if not exists public.ac_movements (
  id text primary key,
  date text not null,
  kind text not null,
  category text not null,
  subcategory text default '',
  description text not null,
  amount numeric not null,
  box_id text not null,
  vehicle_id text,
  installment_id text,
  partner_id text,
  transfer_pair_id text,
  group_id text,
  created_by text,
  created_at timestamptz not null default now(),
  updated_by text,
  updated_at timestamptz not null default now()
);

create table if not exists public.ac_installments (
  id text primary key,
  vehicle_id text not null references public.ac_vehicles(id) on delete cascade,
  direction text not null, -- 'pagar' (compra) | 'cobrar' (venta)
  installment_number integer not null default 1,
  total_installments integer not null default 1,
  due_date text not null,
  amount numeric not null,
  paid_amount numeric not null default 0,
  status text not null default 'pendiente', -- 'pendiente' | 'pagada'
  paid_date text,
  box_id text,
  notes text default '',
  created_by text,
  created_at timestamptz not null default now(),
  updated_by text,
  updated_at timestamptz not null default now()
);

create table if not exists public.ac_audit_log (
  id bigint generated always as identity primary key,
  entity_type text not null,
  entity_id text,
  action text not null,
  summary text not null,
  user_id text not null,
  user_name text not null,
  created_at timestamptz not null default now()
);

-- Permisos de acceso para la app (alfredo y agustin)
alter table public.ac_users enable row level security;
alter table public.ac_boxes enable row level security;
alter table public.ac_categories enable row level security;
alter table public.ac_vehicles enable row level security;
alter table public.ac_vehicle_photos enable row level security;
alter table public.ac_movements enable row level security;
alter table public.ac_installments enable row level security;
alter table public.ac_audit_log enable row level security;

drop policy if exists "ac_users_all" on public.ac_users;
create policy "ac_users_all" on public.ac_users for all to anon, authenticated using (true) with check (true);

drop policy if exists "ac_boxes_all" on public.ac_boxes;
create policy "ac_boxes_all" on public.ac_boxes for all to anon, authenticated using (true) with check (true);

drop policy if exists "ac_categories_all" on public.ac_categories;
create policy "ac_categories_all" on public.ac_categories for all to anon, authenticated using (true) with check (true);

drop policy if exists "ac_vehicles_all" on public.ac_vehicles;
create policy "ac_vehicles_all" on public.ac_vehicles for all to anon, authenticated using (true) with check (true);

drop policy if exists "ac_vehicle_photos_all" on public.ac_vehicle_photos;
create policy "ac_vehicle_photos_all" on public.ac_vehicle_photos for all to anon, authenticated using (true) with check (true);

drop policy if exists "ac_movements_all" on public.ac_movements;
create policy "ac_movements_all" on public.ac_movements for all to anon, authenticated using (true) with check (true);

drop policy if exists "ac_installments_all" on public.ac_installments;
create policy "ac_installments_all" on public.ac_installments for all to anon, authenticated using (true) with check (true);

drop policy if exists "ac_audit_log_all" on public.ac_audit_log;
create policy "ac_audit_log_all" on public.ac_audit_log for all to anon, authenticated using (true) with check (true);

grant usage on schema public to anon, authenticated;
grant all on all tables in schema public to anon, authenticated;
grant all on all sequences in schema public to anon, authenticated;

-- Activar Tiempo Real (WebSockets) en todas las tablas
do $$
declare
  t text;
begin
  foreach t in array array['ac_users','ac_boxes','ac_categories','ac_vehicles','ac_vehicle_photos','ac_movements','ac_installments','ac_audit_log']
  loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then
      null;
    end;
  end loop;
end $$;

-- Bucket de fotos en Supabase Storage
insert into storage.buckets (id, name, public)
values ('vehicle-photos', 'vehicle-photos', true)
on conflict (id) do update set public = true;

drop policy if exists "ac_photos_select" on storage.objects;
create policy "ac_photos_select" on storage.objects for select to anon, authenticated using (bucket_id = 'vehicle-photos');

drop policy if exists "ac_photos_insert" on storage.objects;
create policy "ac_photos_insert" on storage.objects for insert to anon, authenticated with check (bucket_id = 'vehicle-photos');

drop policy if exists "ac_photos_update" on storage.objects;
create policy "ac_photos_update" on storage.objects for update to anon, authenticated using (bucket_id = 'vehicle-photos') with check (bucket_id = 'vehicle-photos');

drop policy if exists "ac_photos_delete" on storage.objects;
create policy "ac_photos_delete" on storage.objects for delete to anon, authenticated using (bucket_id = 'vehicle-photos');

-- Usuarios iniciales
insert into public.ac_users (id, name, initials, color) values
  ('alfredo', 'Alfredo Rau', 'AR', '#d97706'),
  ('agustin', 'Agustín Moggia', 'AM', '#0284c7')
on conflict (id) do nothing;

-- 5 Cajas iniciales
insert into public.ac_boxes (id, name, type, color, created_by, updated_by) values
  ('box_efectivo', 'Efectivo', 'efectivo', '#16a34a', 'alfredo', 'alfredo'),
  ('box_mp_agustin', 'MP Agustín', 'billetera', '#0284c7', 'agustin', 'agustin'),
  ('box_mp_alfredo', 'MP Alfredo', 'billetera', '#2563eb', 'alfredo', 'alfredo'),
  ('box_aporte_alfredo', 'Aporte Alfredo', 'aporte', '#d97706', 'alfredo', 'alfredo'),
  ('box_aporte_agustin', 'Aporte Agustín', 'aporte', '#ea580c', 'agustin', 'agustin')
on conflict (id) do nothing;

-- Categorías iniciales
insert into public.ac_categories (id, group_key, name, created_by) values
  ('cat_v1', 'vehicleExpense', 'Mecánica', 'alfredo'),
  ('cat_v2', 'vehicleExpense', 'Chapa y Pintura', 'alfredo'),
  ('cat_v3', 'vehicleExpense', 'Electricidad', 'alfredo'),
  ('cat_v4', 'vehicleExpense', 'Cubiertas / Alineación', 'alfredo'),
  ('cat_v5', 'vehicleExpense', 'Estética / Lavado / Pulido', 'alfredo'),
  ('cat_v6', 'vehicleExpense', 'Gestoría / Transferencia', 'alfredo'),
  ('cat_v7', 'vehicleExpense', 'Verificación / VTV', 'alfredo'),
  ('cat_v8', 'vehicleExpense', 'Patentes / Multas', 'alfredo'),
  ('cat_v9', 'vehicleExpense', 'Repuestos / Accesorios', 'alfredo'),
  ('cat_v10', 'vehicleExpense', 'Combustible / Traslado', 'alfredo'),
  ('cat_v11', 'vehicleExpense', 'Comisión', 'alfredo'),
  ('cat_v12', 'vehicleExpense', 'Otros', 'alfredo'),
  ('cat_ge1', 'generalExpense', 'Alquiler local', 'alfredo'),
  ('cat_ge2', 'generalExpense', 'Servicios (Luz / Gas / Internet)', 'alfredo'),
  ('cat_ge3', 'generalExpense', 'Publicidad / Portales', 'alfredo'),
  ('cat_ge4', 'generalExpense', 'Sueldos / Jornales', 'alfredo'),
  ('cat_ge5', 'generalExpense', 'Impuestos / Contador', 'alfredo'),
  ('cat_ge6', 'generalExpense', 'Insumos de oficina / limpieza', 'alfredo'),
  ('cat_ge7', 'generalExpense', 'Retiro de socio', 'alfredo'),
  ('cat_ge8', 'generalExpense', 'Otros gastos generales', 'alfredo'),
  ('cat_gi1', 'generalIncome', 'Aporte de socio', 'alfredo'),
  ('cat_gi2', 'generalIncome', 'Comisión / Consignación', 'alfredo'),
  ('cat_gi3', 'generalIncome', 'Intereses / Rendimientos MP', 'alfredo'),
  ('cat_gi4', 'generalIncome', 'Reintegro', 'alfredo'),
  ('cat_gi5', 'generalIncome', 'Otros ingresos', 'alfredo')
on conflict (group_key, name) do nothing;
