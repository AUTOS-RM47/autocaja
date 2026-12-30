(function () {
  "use strict";

  const SB_CFG_KEY = "autocaja_supabase_cfg_v1";

  const DEFAULT_CATEGORIES = {
    vehicleExpense: [
      "Mecánica", "Chapa y Pintura", "Electricidad", "Cubiertas / Alineación",
      "Estética / Lavado / Pulido", "Gestoría / Transferencia", "Verificación / VTV",
      "Patentes / Multas", "Repuestos / Accesorios", "Combustible / Traslado",
      "Comisión", "Otros"
    ],
    generalExpense: [
      "Alquiler local", "Servicios (Luz / Gas / Internet)", "Publicidad / Portales",
      "Sueldos / Jornales", "Impuestos / Contador", "Insumos de oficina / limpieza",
      "Retiro de socio", "Otros gastos generales"
    ],
    generalIncome: [
      "Aporte de socio", "Comisión / Consignación", "Intereses / Rendimientos MP",
      "Reintegro", "Otros ingresos"
    ]
  };

  const DEFAULT_BOXES = [
    { id: "box_efectivo", name: "Efectivo", type: "efectivo", color: "#16a34a" },
    { id: "box_mp_agustin", name: "MP Agustín", type: "billetera", color: "#0284c7" },
    { id: "box_mp_alfredo", name: "MP Alfredo", type: "billetera", color: "#2563eb" },
    { id: "box_aporte_alfredo", name: "Aporte Alfredo", type: "aporte", color: "#d97706" },
    { id: "box_aporte_agustin", name: "Aporte Agustín", type: "aporte", color: "#ea580c" }
  ];

  const SETUP_SQL_TEXT = `-- =============================================================================
-- AutoCaja — Configuración Inicial para Supabase (100% Gratis)
-- Pegá todo este código en Supabase -> SQL Editor -> New query -> Run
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
  direction text not null,
  installment_number integer not null default 1,
  total_installments integer not null default 1,
  due_date text not null,
  amount numeric not null,
  paid_amount numeric not null default 0,
  status text not null default 'pendiente',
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

do $$
declare t text;
begin
  foreach t in array array['ac_users','ac_boxes','ac_categories','ac_vehicles','ac_vehicle_photos','ac_movements','ac_installments','ac_audit_log']
  loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;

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

insert into public.ac_users (id, name, initials, color) values
  ('alfredo', 'Alfredo Rau', 'AR', '#d97706'),
  ('agustin', 'Agustín Moggia', 'AM', '#0284c7')
on conflict (id) do nothing;

insert into public.ac_boxes (id, name, type, color, created_by, updated_by) values
  ('box_efectivo', 'Efectivo', 'efectivo', '#16a34a', 'alfredo', 'alfredo'),
  ('box_mp_agustin', 'MP Agustín', 'billetera', '#0284c7', 'agustin', 'agustin'),
  ('box_mp_alfredo', 'MP Alfredo', 'billetera', '#2563eb', 'alfredo', 'alfredo'),
  ('box_aporte_alfredo', 'Aporte Alfredo', 'aporte', '#d97706', 'alfredo', 'alfredo'),
  ('box_aporte_agustin', 'Aporte Agustín', 'aporte', '#ea580c', 'agustin', 'agustin')
on conflict (id) do nothing;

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
on conflict (group_key, name) do nothing;`;

  const INSTALLMENTS_MIGRATION_SQL = `alter table public.ac_movements add column if not exists installment_id text;
alter table public.ac_movements add column if not exists partner_id text;

create table if not exists public.ac_installments (
  id text primary key,
  vehicle_id text not null references public.ac_vehicles(id) on delete cascade,
  direction text not null,
  installment_number integer not null default 1,
  total_installments integer not null default 1,
  due_date text not null,
  amount numeric not null,
  paid_amount numeric not null default 0,
  status text not null default 'pendiente',
  paid_date text,
  box_id text,
  notes text default '',
  created_by text,
  created_at timestamptz not null default now(),
  updated_by text,
  updated_at timestamptz not null default now()
);

alter table public.ac_installments enable row level security;
drop policy if exists "ac_installments_all" on public.ac_installments;
create policy "ac_installments_all" on public.ac_installments for all to anon, authenticated using (true) with check (true);

grant usage on schema public to anon, authenticated;
grant all on all tables in schema public to anon, authenticated;
grant all on all sequences in schema public to anon, authenticated;

do $$ begin
  alter publication supabase_realtime add table public.ac_installments;
exception when duplicate_object then null;
end $$;`;

  const uid = (p = "id") => `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
  const nowISO = () => new Date().toISOString();
  const todayISO = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  const moneyFmt = (n) => `$ ${Math.abs(Number(n) || 0).toLocaleString("es-AR", { maximumFractionDigits: 2 })}`;

  function addDaysToISO(iso, days) {
    const parts = String(iso || todayISO()).split("-").map(Number);
    const d = new Date(parts[0], (parts[1] || 1) - 1, parts[2] || 1);
    d.setDate(d.getDate() + days);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function addMonthsToISO(iso, months) {
    const parts = String(iso || todayISO()).split("-").map(Number);
    const y = parts[0] || new Date().getFullYear();
    const m = (parts[1] || 1) - 1;
    const day = parts[2] || 1;
    const target = new Date(y, m + months, 1);
    const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
    target.setDate(Math.min(day, lastDay));
    return `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, "0")}-${String(target.getDate()).padStart(2, "0")}`;
  }

  function buildInstallmentSchedule(plan) {
    if (!plan) return [];
    const count = Math.max(1, Math.min(120, parseInt(plan.count, 10) || 1));
    const firstDueDate = String(plan.firstDueDate || addMonthsToISO(todayISO(), 1));
    const frequency = String(plan.frequency || "mensual");
    const totalFinanced = round2(plan.totalFinanced);
    const perInstallment = round2(plan.amountPerInstallment) || (totalFinanced > 0 ? round2(totalFinanced / count) : 0);
    if (perInstallment <= 0) return [];
    const rows = [];
    for (let i = 0; i < count; i++) {
      let dueDate = firstDueDate;
      if (i > 0) {
        if (frequency === "semanal") dueDate = addDaysToISO(firstDueDate, i * 7);
        else if (frequency === "quincenal") dueDate = addDaysToISO(firstDueDate, i * 15);
        else dueDate = addMonthsToISO(firstDueDate, i);
      }
      rows.push({ installmentNumber: i + 1, totalInstallments: count, dueDate, amount: perInstallment });
    }
    return rows;
  }

  function isMissingInstallmentsError(err) {
    if (!err) return false;
    const msg = String(err.message || "").toLowerCase();
    return err.code === "42P01" || err.code === "PGRST205" || msg.includes("ac_installments") || msg.includes("does not exist") || msg.includes("could not find the table");
  }

  let hasPartnerIdCol = null;

  function isMissingPartnerColError(err) {
    if (!err) return false;
    const msg = String(err.message || "").toLowerCase();
    return msg.includes("partner_id") && (msg.includes("does not exist") || msg.includes("schema cache") || msg.includes("could not find"));
  }

  function formatPartnerDescription(rawDesc, subcategory, partnerName) {
    const clean = String(rawDesc || "").trim();
    if (!partnerName) return clean || subcategory;
    if (!clean) return `${subcategory} — ${partnerName}`;
    const norm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const first = norm(partnerName.split(" ")[0]);
    if (norm(clean).includes(norm(partnerName)) || (first && norm(clean).includes(first))) {
      return clean;
    }
    return `${clean} (${partnerName})`;
  }

  async function hashPinBrowser(pin) {
    const enc = new TextEncoder().encode(`autocaja:${String(pin)}`);
    const digest = await crypto.subtle.digest("SHA-256", enc);
    return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  function dataUrlToBlob(dataUrl) {
    const parts = String(dataUrl).split(",");
    const mimeMatch = parts[0].match(/:(.*?);/);
    const mime = mimeMatch ? mimeMatch[1] : "image/jpeg";
    const bin = atob(parts[1]);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return { blob: new Blob([arr], { type: mime }), mime };
  }

  function readSavedConfig() {
    try {
      const params = new URLSearchParams(window.location.search);
      const cfgParam = params.get("cfg");
      if (cfgParam) {
        const decoded = JSON.parse(decodeURIComponent(escape(atob(cfgParam))));
        if (decoded && decoded.url && decoded.key) {
          localStorage.setItem(SB_CFG_KEY, JSON.stringify({ url: decoded.url.trim(), key: decoded.key.trim() }));
          params.delete("cfg");
          const clean = window.location.pathname + (params.toString() ? `?${params.toString()}` : "");
          window.history.replaceState({}, "", clean);
        }
      }
    } catch (_) {}

    try {
      const raw = localStorage.getItem(SB_CFG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.url && parsed.key) return parsed;
      }
    } catch (_) {}
    return null;
  }

  let sbClient = null;
  let sbCfg = null;
  let rtChannel = null;
  let onlineUsers = [];
  let lastAuditSeenId = 0;
  let revisionCounter = 1;
  let localWriteTimestamp = 0;
  let syncCallback = null;
  let presenceCallback = null;
  let statusCallback = null;
  let debounceTimer = null;

  function ensureClient() {
    if (sbClient) return sbClient;
    sbCfg = readSavedConfig();
    if (!sbCfg || !window.supabase?.createClient) return null;
    sbClient = window.supabase.createClient(sbCfg.url, sbCfg.key, {
      realtime: { params: { eventsPerSecond: 10 } }
    });
    return sbClient;
  }

  async function requireSbUser(userId, pin = "") {
    const sb = ensureClient();
    const { data, error } = await sb.from("ac_users").select("*").eq("id", userId).single();
    if (error || !data) throw new Error("Seleccioná un usuario válido (Alfredo Rau o Agustín Moggia).");
    if (data.pin_hash) {
      const h = await hashPinBrowser(pin || "");
      if (h !== data.pin_hash) throw new Error(`PIN incorrecto para ${data.name}`);
    }
    return data;
  }

  async function addAudit(entityType, entityId, action, summary, user) {
    const sb = ensureClient();
    await sb.from("ac_audit_log").insert({
      entity_type: entityType,
      entity_id: entityId || null,
      action,
      summary,
      user_id: user.id,
      user_name: user.name
    });
  }

  async function uploadPhotoToSupabase(vehicleId, photoInput) {
    const sb = ensureClient();
    const dataUrl = typeof photoInput === "string" ? photoInput : photoInput?.dataUrl;
    if (!dataUrl || !dataUrl.startsWith("data:image/")) return null;
    const { blob, mime } = dataUrlToBlob(dataUrl);
    const ext = mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : "jpg";
    const phId = uid("ph");
    const storagePath = `${vehicleId}/${phId}.${ext}`;
    const { error } = await sb.storage.from("vehicle-photos").upload(storagePath, blob, {
      contentType: mime,
      upsert: false
    });
    if (error) throw new Error(`Error subiendo foto: ${error.message}`);
    const { data: pub } = sb.storage.from("vehicle-photos").getPublicUrl(storagePath);
    return {
      id: phId,
      storagePath,
      publicUrl: pub.publicUrl,
      originalName: String(photoInput?.name || `${phId}.${ext}`).slice(0, 140)
    };
  }

  async function fetchFullState() {
    const sb = ensureClient();
    const [uRes, bRes, cRes, vRes, pRes, mRes, iRes, aRes] = await Promise.all([
      sb.from("ac_users").select("id,name,initials,color,pin_hash").order("id"),
      sb.from("ac_boxes").select("*").order("created_at", { ascending: true }),
      sb.from("ac_categories").select("*").order("created_at", { ascending: true }),
      sb.from("ac_vehicles").select("*").order("created_at", { ascending: false }),
      sb.from("ac_vehicle_photos").select("*").order("sort_order", { ascending: true }).order("created_at", { ascending: true }),
      sb.from("ac_movements").select("*").order("date", { ascending: false }).order("created_at", { ascending: false }),
      sb.from("ac_installments").select("*").order("due_date", { ascending: true }).order("installment_number", { ascending: true }),
      sb.from("ac_audit_log").select("*").order("id", { ascending: false }).limit(60)
    ]);

    const firstErr = [uRes, bRes, cRes, vRes, pRes, mRes, aRes].find((r) => r.error)?.error;
    if (firstErr) throw new Error(firstErr.message);

    let needsInstallmentsMigration = false;
    let instRows = [];
    if (iRes.error) {
      if (isMissingInstallmentsError(iRes.error)) {
        needsInstallmentsMigration = true;
      } else {
        throw new Error(iRes.error.message);
      }
    } else {
      instRows = iRes.data || [];
    }

    const users = (uRes.data || []).map((u) => ({
      id: u.id, name: u.name, initials: u.initials, color: u.color, hasPin: Boolean(u.pin_hash)
    }));
    const boxes = (bRes.data || []).map((b) => ({
      id: b.id, name: b.name, type: b.type, color: b.color,
      createdBy: b.created_by, createdAt: b.created_at, updatedBy: b.updated_by, updatedAt: b.updated_at
    }));
    const categories = { vehicleExpense: [], generalExpense: [], generalIncome: [] };
    for (const c of (cRes.data || [])) {
      if (categories[c.group_key]) categories[c.group_key].push(c.name);
    }

    const photosMap = new Map();
    for (const p of (pRes.data || [])) {
      if (!photosMap.has(p.vehicle_id)) photosMap.set(p.vehicle_id, []);
      photosMap.get(p.vehicle_id).push({
        id: p.id, url: p.public_url, storagePath: p.storage_path, name: p.original_name,
        sortOrder: p.sort_order, createdBy: p.created_by, createdAt: p.created_at
      });
    }

    const vehicles = (vRes.data || []).map((v) => ({
      id: v.id, status: v.status, brand: v.brand, model: v.model, version: v.version || "",
      year: v.year, km: v.km || 0, plate: v.plate || "", type: v.type || "Auto",
      color: v.color || "", fuel: v.fuel || "Nafta", transmission: v.transmission || "Manual",
      doors: v.doors || "5", engineNumber: v.engine_number || "", chassisNumber: v.chassis_number || "",
      purchaseDate: v.purchase_date || "", purchasePrice: Number(v.purchase_price) || 0,
      sellerName: v.seller_name || "", sellerPhone: v.seller_phone || "",
      suggestedPrice: Number(v.suggested_price) || 0, usdRef: Number(v.usd_ref) || 0,
      docs: v.docs_json || {}, notes: v.notes || "",
      saleDate: v.sale_date || null,
      salePrice: v.sale_price !== null && v.sale_price !== undefined ? Number(v.sale_price) : null,
      buyerName: v.buyer_name || "", buyerDni: v.buyer_dni || "", buyerPhone: v.buyer_phone || "",
      saleNotes: v.sale_notes || "",
      photos: photosMap.get(v.id) || [],
      createdBy: v.created_by, createdAt: v.created_at, updatedBy: v.updated_by, updatedAt: v.updated_at
    }));

    if (Array.isArray(mRes.data) && mRes.data.length > 0) {
      hasPartnerIdCol = Object.prototype.hasOwnProperty.call(mRes.data[0], "partner_id");
    }

    const movements = (mRes.data || []).map((m) => ({
      id: m.id, date: m.date, kind: m.kind, category: m.category, subcategory: m.subcategory || "",
      description: m.description, amount: Number(m.amount) || 0, boxId: m.box_id,
      vehicleId: m.vehicle_id || null, installmentId: m.installment_id || null,
      partnerId: m.partner_id || null,
      transferPairId: m.transfer_pair_id || null, groupId: m.group_id || null,
      createdBy: m.created_by, createdAt: m.created_at, updatedBy: m.updated_by, updatedAt: m.updated_at
    }));

    const installments = instRows.map((i) => ({
      id: i.id, vehicleId: i.vehicle_id, direction: i.direction,
      installmentNumber: i.installment_number, totalInstallments: i.total_installments,
      dueDate: i.due_date, amount: Number(i.amount) || 0, paidAmount: Number(i.paid_amount) || 0,
      status: i.status, paidDate: i.paid_date || null, boxId: i.box_id || null,
      notes: i.notes || "", createdBy: i.created_by, createdAt: i.created_at,
      updatedBy: i.updated_by, updatedAt: i.updated_at
    }));

    const auditLog = (aRes.data || []).map((a) => ({
      id: a.id, entityType: a.entity_type, entityId: a.entity_id, action: a.action,
      summary: a.summary, userId: a.user_id, userName: a.user_name, createdAt: a.created_at
    }));
    if (auditLog.length && auditLog[0].id > lastAuditSeenId) {
      lastAuditSeenId = auditLog[0].id;
    }

    return {
      revision: ++revisionCounter,
      isDemo: false,
      needsInstallmentsMigration,
      users,
      boxes,
      categories,
      vehicles,
      movements,
      installments,
      auditLog,
      onlineUsers
    };
  }

  function connectRealtime({ userId, userObj, onSync, onPresence, onStatus }) {
    syncCallback = onSync;
    presenceCallback = onPresence;
    statusCallback = onStatus;

    const sb = ensureClient();
    if (!sb) return;

    if (rtChannel) {
      try { sb.removeChannel(rtChannel); } catch (_) {}
      rtChannel = null;
    }

    rtChannel = sb.channel("autocaja-live", {
      config: { presence: { key: `${userId || "anon"}_${Math.random().toString(36).slice(2, 6)}` } }
    });

    const tables = ["ac_users", "ac_boxes", "ac_categories", "ac_vehicles", "ac_vehicle_photos", "ac_movements", "ac_installments", "ac_audit_log"];
    for (const tbl of tables) {
      rtChannel.on("postgres_changes", { event: "*", schema: "public", table: tbl }, () => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(async () => {
          try {
            const prevAuditId = lastAuditSeenId;
            const st = await fetchFullState();
            const isLocalEcho = Date.now() - localWriteTimestamp < 1800;
            const newestAudit = st.auditLog?.[0];
            const toastMsg = (!isLocalEcho && newestAudit && newestAudit.id > prevAuditId)
              ? `${newestAudit.userName}: ${newestAudit.summary}`
              : null;
            if (syncCallback) syncCallback(st, toastMsg);
          } catch (_) {}
        }, 120);
      });
    }

    rtChannel.on("presence", { event: "sync" }, () => {
      const pState = rtChannel.presenceState();
      const map = new Map();
      for (const list of Object.values(pState)) {
        for (const item of list) {
          if (!item.userId) continue;
          const existing = map.get(item.userId) || { id: item.userId, name: item.name, initials: item.initials, color: item.color, connections: 0 };
          existing.connections++;
          map.set(item.userId, existing);
        }
      }
      onlineUsers = Array.from(map.values());
      if (presenceCallback) presenceCallback(onlineUsers);
    });

    rtChannel.subscribe(async (status) => {
      if (statusCallback) statusCallback(status === "SUBSCRIBED");
      if (status === "SUBSCRIBED" && userObj) {
        try {
          await rtChannel.track({
            userId: userObj.id,
            name: userObj.name,
            initials: userObj.initials,
            color: userObj.color
          });
        } catch (_) {}
      }
    });
  }

  async function request(method, pathname, body = {}, headers = {}) {
    const sb = ensureClient();
    if (!sb) throw new Error("Conectá primero tu base de datos Supabase.");

    // Auth verify (no write)
    if (method === "POST" && pathname === "/api/auth/verify") {
      const u = await requireSbUser(body.userId, body.pin);
      return { ok: true, user: { id: u.id, name: u.name, initials: u.initials, color: u.color, hasPin: Boolean(u.pin_hash) } };
    }

    const userId = headers["x-user-id"] || body.userId || "";
    const pin = headers["x-user-pin"] || body.pin || "";
    const user = await requireSbUser(userId, pin);
    localWriteTimestamp = Date.now();
    const ts = nowISO();

    // Update PIN
    if (method === "POST" && pathname === "/api/users/pin") {
      const newPin = String(body.newPin || "").trim();
      if (newPin && !/^\d{4,6}$/.test(newPin)) throw new Error("El PIN debe tener entre 4 y 6 dígitos.");
      const hashed = newPin ? await hashPinBrowser(newPin) : null;
      const { error } = await sb.from("ac_users").update({ pin_hash: hashed }).eq("id", user.id);
      if (error) throw new Error(error.message);
      await addAudit("user", user.id, "update", "Actualizó su PIN", user);
      return { ok: true, state: await fetchFullState() };
    }

    // Create Vehicle
    if (method === "POST" && pathname === "/api/vehicles") {
      const brand = String(body.brand || "").trim();
      const model = String(body.model || "").trim();
      if (!brand || !model) throw new Error("Completá Marca y Modelo.");
      const plate = String(body.plate || "").trim().toUpperCase().replace(/\s+/g, "");
      const purchasePrice = round2(body.purchasePrice);
      const purchaseDate = String(body.purchaseDate || todayISO());
      const splitRows = Array.isArray(body.splitRows) ? body.splitRows.filter((r) => r.boxId && round2(r.amount) > 0) : [];
      const paidUpfront = round2(splitRows.reduce((s, r) => s + round2(r.amount), 0));
      const instPlan = body.installmentsPlan && Number(body.installmentsPlan.count) > 0 ? body.installmentsPlan : null;

      if (body.registerCash && purchasePrice > 0) {
        if (paidUpfront > purchasePrice + 0.01) {
          throw new Error("El pago inicial no puede superar el precio de compra.");
        }
        if (!instPlan && (!splitRows.length || Math.abs(paidUpfront - purchasePrice) > 0.01)) {
          throw new Error("La suma asignada a cajas no coincide con el precio de compra o falta activar cuotas.");
        }
      }

      const schedule = instPlan
        ? buildInstallmentSchedule({ ...instPlan, totalFinanced: Math.max(0, round2(purchasePrice - (body.registerCash ? paidUpfront : 0))) })
        : [];
      if (instPlan && !schedule.length) {
        throw new Error("Verificá la cantidad y el monto de las cuotas a pagar.");
      }

      const newId = uid("veh");
      const { error: vErr } = await sb.from("ac_vehicles").insert({
        id: newId, status: "disponible", brand, model, version: String(body.version || "").trim(),
        year: parseInt(body.year, 10) || new Date().getFullYear(), km: parseInt(body.km, 10) || 0,
        plate, type: String(body.type || "Auto"), color: String(body.color || "").trim(),
        fuel: String(body.fuel || "Nafta"), transmission: String(body.transmission || "Manual"),
        doors: String(body.doors || "5"),
        engine_number: String(body.engineNumber || "").trim().toUpperCase(),
        chassis_number: String(body.chassisNumber || "").trim().toUpperCase(),
        purchase_date: purchaseDate, purchase_price: purchasePrice,
        seller_name: String(body.sellerName || "").trim(), seller_phone: String(body.sellerPhone || "").trim(),
        suggested_price: round2(body.suggestedPrice), usd_ref: round2(body.usdRef),
        docs_json: body.docs || {}, notes: String(body.notes || "").trim(),
        created_by: user.id, created_at: ts, updated_by: user.id, updated_at: ts
      });
      if (vErr) throw new Error(vErr.message);

      if (Array.isArray(body.photos) && body.photos.length) {
        for (let i = 0; i < body.photos.length; i++) {
          const up = await uploadPhotoToSupabase(newId, body.photos[i]);
          if (up) {
            await sb.from("ac_vehicle_photos").insert({
              id: up.id, vehicle_id: newId, storage_path: up.storagePath,
              public_url: up.publicUrl, original_name: up.originalName, sort_order: i, created_by: user.id
            });
          }
        }
      }

      if (body.registerCash && splitRows.length) {
        const grp = splitRows.length > 1 ? uid("grp") : null;
        const { data: boxesData } = await sb.from("ac_boxes").select("id,name");
        const bMap = new Map((boxesData || []).map((b) => [b.id, b.name]));
        const movRows = splitRows.map((r) => ({
          id: uid("mv"), date: purchaseDate, kind: "egreso", category: "compra_vehiculo", subcategory: "Compra",
          description: `Compra ${brand} ${model}${plate ? ` (${plate})` : ""}${schedule.length ? " (Entrega)" : ""}${splitRows.length > 1 ? ` — ${bMap.get(r.boxId) || ""}` : ""}`,
          amount: round2(r.amount), box_id: r.boxId, vehicle_id: newId, group_id: grp,
          created_by: user.id, created_at: ts, updated_by: user.id, updated_at: ts
        }));
        await sb.from("ac_movements").insert(movRows);
      }

      if (schedule.length) {
        const instRows = schedule.map((row) => ({
          id: uid("inst"), vehicle_id: newId, direction: "pagar",
          installment_number: row.installmentNumber, total_installments: row.totalInstallments,
          due_date: row.dueDate, amount: row.amount, paid_amount: 0, status: "pendiente",
          notes: String(instPlan.notes || "").trim(), created_by: user.id, created_at: ts, updated_by: user.id, updated_at: ts
        }));
        const { error: iErr } = await sb.from("ac_installments").insert(instRows);
        if (iErr) {
          if (isMissingInstallmentsError(iErr)) {
            throw new Error("El vehículo se guardó, pero falta actualizar Supabase para Cuotas. Tocá 'Actualizar base (Cuotas)' arriba.");
          }
          throw new Error(iErr.message);
        }
      }

      await addAudit("vehicle", newId, "create", `Ingresó ${brand} ${model}${plate ? ` (${plate})` : ""} a stock${schedule.length ? ` (${schedule.length} cuotas)` : ""}`, user);
      return { ok: true, id: newId, state: await fetchFullState() };
    }

    // Update / Delete Vehicle
    const vehM = pathname.match(/^\/api\/vehicles\/([^/]+)$/);
    if (vehM && method === "PUT") {
      const vehId = decodeURIComponent(vehM[1]);
      const brand = String(body.brand || "").trim();
      const model = String(body.model || "").trim();
      if (!brand || !model) throw new Error("Completá Marca y Modelo.");
      const plate = String(body.plate || "").trim().toUpperCase().replace(/\s+/g, "");
      const { error } = await sb.from("ac_vehicles").update({
        brand, model, version: String(body.version || "").trim(),
        year: parseInt(body.year, 10) || new Date().getFullYear(), km: parseInt(body.km, 10) || 0,
        plate, type: String(body.type || "Auto"), color: String(body.color || "").trim(),
        fuel: String(body.fuel || "Nafta"), transmission: String(body.transmission || "Manual"),
        doors: String(body.doors || "5"),
        engine_number: String(body.engineNumber || "").trim().toUpperCase(),
        chassis_number: String(body.chassisNumber || "").trim().toUpperCase(),
        purchase_date: String(body.purchaseDate || todayISO()), purchase_price: round2(body.purchasePrice),
        seller_name: String(body.sellerName || "").trim(), seller_phone: String(body.sellerPhone || "").trim(),
        suggested_price: round2(body.suggestedPrice), usd_ref: round2(body.usdRef),
        docs_json: body.docs || {}, notes: String(body.notes || "").trim(),
        updated_by: user.id, updated_at: ts
      }).eq("id", vehId);
      if (error) throw new Error(error.message);
      await addAudit("vehicle", vehId, "update", `Editó ficha de ${brand} ${model}${plate ? ` (${plate})` : ""}`, user);
      return { ok: true, state: await fetchFullState() };
    }

    if (vehM && method === "DELETE") {
      const vehId = decodeURIComponent(vehM[1]);
      const { data: v } = await sb.from("ac_vehicles").select("brand,model,plate").eq("id", vehId).single();
      const { data: phs } = await sb.from("ac_vehicle_photos").select("storage_path").eq("vehicle_id", vehId);
      if (phs && phs.length) {
        await sb.storage.from("vehicle-photos").remove(phs.map((p) => p.storage_path));
      }
      await sb.from("ac_movements").delete().eq("vehicle_id", vehId);
      await sb.from("ac_vehicles").delete().eq("id", vehId);
      if (v) await addAudit("vehicle", vehId, "delete", `Eliminó ${v.brand} ${v.model}${v.plate ? ` (${v.plate})` : ""}`, user);
      return { ok: true, state: await fetchFullState() };
    }

    // Docs toggle
    const docsM = pathname.match(/^\/api\/vehicles\/([^/]+)\/docs$/);
    if (docsM && method === "POST") {
      const vehId = decodeURIComponent(docsM[1]);
      const { data: v } = await sb.from("ac_vehicles").select("brand,model,docs_json").eq("id", vehId).single();
      if (!v) throw new Error("Vehículo no encontrado.");
      const docs = { ...(v.docs_json || {}) };
      docs[body.key] = !docs[body.key];
      await sb.from("ac_vehicles").update({ docs_json: docs, updated_by: user.id, updated_at: ts }).eq("id", vehId);
      await addAudit("vehicle", vehId, "update", `Actualizó documentación de ${v.brand} ${v.model}`, user);
      return { ok: true, state: await fetchFullState() };
    }

    // Photos add
    const phAddM = pathname.match(/^\/api\/vehicles\/([^/]+)\/photos$/);
    if (phAddM && method === "POST") {
      const vehId = decodeURIComponent(phAddM[1]);
      const { data: v } = await sb.from("ac_vehicles").select("brand,model").eq("id", vehId).single();
      if (!v) throw new Error("Vehículo no encontrado.");
      const { data: cur } = await sb.from("ac_vehicle_photos").select("sort_order").eq("vehicle_id", vehId).order("sort_order", { ascending: false }).limit(1);
      let nextOrder = cur && cur.length ? (cur[0].sort_order + 1) : 0;
      const items = Array.isArray(body.photos) ? body.photos : [];
      for (const item of items) {
        const up = await uploadPhotoToSupabase(vehId, item);
        if (up) {
          await sb.from("ac_vehicle_photos").insert({
            id: up.id, vehicle_id: vehId, storage_path: up.storagePath,
            public_url: up.publicUrl, original_name: up.originalName, sort_order: nextOrder++, created_by: user.id
          });
        }
      }
      await sb.from("ac_vehicles").update({ updated_by: user.id, updated_at: ts }).eq("id", vehId);
      await addAudit("photo", vehId, "create", `Agregó ${items.length} foto(s) a ${v.brand} ${v.model}`, user);
      return { ok: true, state: await fetchFullState() };
    }

    // Photo cover
    const phCovM = pathname.match(/^\/api\/vehicles\/([^/]+)\/photos\/([^/]+)\/cover$/);
    if (phCovM && method === "POST") {
      const vehId = decodeURIComponent(phCovM[1]);
      const photoId = decodeURIComponent(phCovM[2]);
      const { data: v } = await sb.from("ac_vehicles").select("brand,model").eq("id", vehId).single();
      const { data: list } = await sb.from("ac_vehicle_photos").select("id").eq("vehicle_id", vehId).order("sort_order", { ascending: true });
      const ordered = [photoId, ...(list || []).map((p) => p.id).filter((id) => id !== photoId)];
      for (let i = 0; i < ordered.length; i++) {
        await sb.from("ac_vehicle_photos").update({ sort_order: i }).eq("id", ordered[i]);
      }
      if (v) await addAudit("photo", vehId, "update", `Cambió portada de ${v.brand} ${v.model}`, user);
      return { ok: true, state: await fetchFullState() };
    }

    // Photo delete
    const phDelM = pathname.match(/^\/api\/vehicles\/([^/]+)\/photos\/([^/]+)$/);
    if (phDelM && method === "DELETE") {
      const vehId = decodeURIComponent(phDelM[1]);
      const photoId = decodeURIComponent(phDelM[2]);
      const { data: ph } = await sb.from("ac_vehicle_photos").select("*").eq("id", photoId).single();
      const { data: v } = await sb.from("ac_vehicles").select("brand,model").eq("id", vehId).single();
      if (ph?.storage_path) await sb.storage.from("vehicle-photos").remove([ph.storage_path]);
      await sb.from("ac_vehicle_photos").delete().eq("id", photoId);
      if (v) await addAudit("photo", vehId, "delete", `Eliminó una foto de ${v.brand} ${v.model}`, user);
      return { ok: true, state: await fetchFullState() };
    }

    // Sell Vehicle
    const sellM = pathname.match(/^\/api\/vehicles\/([^/]+)\/sell$/);
    if (sellM && method === "POST") {
      const vehId = decodeURIComponent(sellM[1]);
      const { data: v } = await sb.from("ac_vehicles").select("*").eq("id", vehId).single();
      if (!v) throw new Error("Vehículo no encontrado.");
      if (v.status === "vendido") throw new Error("Este vehículo ya fue vendido.");

      const salePrice = round2(body.salePrice);
      const saleDate = String(body.saleDate || todayISO());
      const splitRows = Array.isArray(body.splitRows) ? body.splitRows.filter((r) => r.boxId && round2(r.amount) > 0) : [];
      const paidUpfront = round2(splitRows.reduce((s, r) => s + round2(r.amount), 0));
      const instPlan = body.installmentsPlan && Number(body.installmentsPlan.count) > 0 ? body.installmentsPlan : null;

      if (salePrice <= 0) {
        throw new Error("Ingresá un precio de venta válido.");
      }
      if (paidUpfront > salePrice + 0.01) {
        throw new Error("El cobro inicial no puede superar el precio de venta.");
      }
      if (!instPlan && (!splitRows.length || Math.abs(paidUpfront - salePrice) > 0.01)) {
        throw new Error("La suma cobrada en cajas debe coincidir con el precio de venta o activar cuotas por el saldo.");
      }

      const schedule = instPlan
        ? buildInstallmentSchedule({ ...instPlan, totalFinanced: Math.max(0, round2(salePrice - paidUpfront)) })
        : [];
      if (instPlan && !schedule.length) {
        throw new Error("Verificá la cantidad y el monto de las cuotas a cobrar.");
      }

      const movsToInsert = [];
      if (body.extraExpense && round2(body.extraExpense.amount) > 0 && body.extraExpense.boxId) {
        movsToInsert.push({
          id: uid("mv"), date: saleDate, kind: "egreso", category: "gasto_vehiculo", subcategory: "Comisión",
          description: String(body.extraExpense.description || "Gasto de venta").trim(),
          amount: round2(body.extraExpense.amount), box_id: body.extraExpense.boxId, vehicle_id: vehId,
          created_by: user.id, created_at: ts, updated_by: user.id, updated_at: ts
        });
      }

      if (splitRows.length) {
        const { data: boxesData } = await sb.from("ac_boxes").select("id,name");
        const bMap = new Map((boxesData || []).map((b) => [b.id, b.name]));
        const grp = splitRows.length > 1 ? uid("grp") : null;
        for (const r of splitRows) {
          movsToInsert.push({
            id: uid("mv"), date: saleDate, kind: "ingreso", category: "venta_vehiculo", subcategory: "Venta",
            description: `Venta ${v.brand} ${v.model}${v.plate ? ` (${v.plate})` : ""}${schedule.length ? " (Entrega)" : ""}${splitRows.length > 1 ? ` — ${bMap.get(r.boxId) || ""}` : ""}`,
            amount: round2(r.amount), box_id: r.boxId, vehicle_id: vehId, group_id: grp,
            created_by: user.id, created_at: ts, updated_by: user.id, updated_at: ts
          });
        }
      }
      if (movsToInsert.length) {
        await sb.from("ac_movements").insert(movsToInsert);
      }

      if (schedule.length) {
        const instRows = schedule.map((row) => ({
          id: uid("inst"), vehicle_id: vehId, direction: "cobrar",
          installment_number: row.installmentNumber, total_installments: row.totalInstallments,
          due_date: row.dueDate, amount: row.amount, paid_amount: 0, status: "pendiente",
          notes: String(instPlan.notes || "").trim(), created_by: user.id, created_at: ts, updated_by: user.id, updated_at: ts
        }));
        const { error: iErr } = await sb.from("ac_installments").insert(instRows);
        if (iErr) {
          if (isMissingInstallmentsError(iErr)) {
            throw new Error("La venta se registró, pero falta actualizar Supabase para Cuotas. Tocá 'Actualizar base (Cuotas)' arriba.");
          }
          throw new Error(iErr.message);
        }
      }

      await sb.from("ac_vehicles").update({
        status: "vendido", sale_date: saleDate, sale_price: salePrice,
        buyer_name: String(body.buyerName || "").trim(), buyer_dni: String(body.buyerDni || "").trim(),
        buyer_phone: String(body.buyerPhone || "").trim(), sale_notes: String(body.saleNotes || "").trim(),
        updated_by: user.id, updated_at: ts
      }).eq("id", vehId);
      await addAudit("vehicle", vehId, "sell", `Vendió ${v.brand} ${v.model}${v.plate ? ` (${v.plate})` : ""} por ${moneyFmt(salePrice)}${schedule.length ? ` (${schedule.length} cuotas)` : ""}`, user);
      return { ok: true, state: await fetchFullState() };
    }

    // Revert sale
    const revM = pathname.match(/^\/api\/vehicles\/([^/]+)\/revert-sale$/);
    if (revM && method === "POST") {
      const vehId = decodeURIComponent(revM[1]);
      const { data: v } = await sb.from("ac_vehicles").select("brand,model").eq("id", vehId).single();
      await sb.from("ac_movements").delete().eq("vehicle_id", vehId).in("category", ["venta_vehiculo", "cobro_cuota_venta"]);
      try {
        await sb.from("ac_installments").delete().eq("vehicle_id", vehId).eq("direction", "cobrar");
      } catch (_) {}
      await sb.from("ac_vehicles").update({
        status: "disponible", sale_date: null, sale_price: null, buyer_name: null, buyer_dni: null, buyer_phone: null, sale_notes: null,
        updated_by: user.id, updated_at: ts
      }).eq("id", vehId);
      if (v) await addAudit("vehicle", vehId, "revert_sale", `Revirtió venta de ${v.brand} ${v.model} (volvió a Disponible)`, user);
      return { ok: true, state: await fetchFullState() };
    }

    // Movements
    if (method === "POST" && pathname === "/api/movements") {
      const amount = round2(body.amount);
      const date = String(body.date || todayISO());
      if (amount <= 0) throw new Error("El monto debe ser mayor a cero.");

      if (body.mode === "transferencia") {
        if (!body.fromBoxId || !body.toBoxId || body.fromBoxId === body.toBoxId) throw new Error("Elegí dos cajas distintas.");
        const { data: boxesData } = await sb.from("ac_boxes").select("id,name").in("id", [body.fromBoxId, body.toBoxId]);
        const bMap = new Map((boxesData || []).map((b) => [b.id, b.name]));
        const desc = String(body.description || "").trim() || `Transferencia ${bMap.get(body.fromBoxId) || ""} → ${bMap.get(body.toBoxId) || ""}`;
        const pairId = uid("tr");
        await sb.from("ac_movements").insert([
          { id: uid("mv"), date, kind: "egreso", category: "transferencia", subcategory: "Transferencia", description: desc, amount, box_id: body.fromBoxId, transfer_pair_id: pairId, created_by: user.id, created_at: ts, updated_by: user.id, updated_at: ts },
          { id: uid("mv"), date, kind: "ingreso", category: "transferencia", subcategory: "Transferencia", description: desc, amount, box_id: body.toBoxId, transfer_pair_id: pairId, created_by: user.id, created_at: ts, updated_by: user.id, updated_at: ts }
        ]);
        await addAudit("movement", pairId, "create", `Transfirió ${moneyFmt(amount)} (${bMap.get(body.fromBoxId) || ""} → ${bMap.get(body.toBoxId) || ""})`, user);
        return { ok: true, state: await fetchFullState() };
      }

      const kind = body.kind === "ingreso" ? "ingreso" : "egreso";
      const vehicleId = kind === "egreso" && body.vehicleId ? String(body.vehicleId) : null;
      const subcategory = String(body.subcategory || "").trim();
      let category = "gasto_general";
      if (kind === "ingreso") category = subcategory.toLowerCase() === "aporte de socio" ? "aporte" : "ingreso_general";
      else if (vehicleId) category = "gasto_vehiculo";
      else if (subcategory.toLowerCase() === "retiro de socio") category = "retiro";

      const isPartnerMove = category === "aporte" || category === "retiro";
      const partnerId = isPartnerMove ? (String(body.partnerId || "").trim() || user.id) : null;
      let partnerName = "";
      if (partnerId) {
        const { data: pu } = await sb.from("ac_users").select("name").eq("id", partnerId).single();
        partnerName = pu?.name || partnerId;
      }

      const description = isPartnerMove
        ? formatPartnerDescription(body.description, subcategory, partnerName)
        : (String(body.description || "").trim() || subcategory || (kind === "ingreso" ? "Ingreso" : "Egreso"));
      const mvId = uid("mv");
      const insertRow = {
        id: mvId, date, kind, category, subcategory, description, amount,
        box_id: body.boxId, vehicle_id: vehicleId,
        created_by: user.id, created_at: ts, updated_by: user.id, updated_at: ts
      };
      if (hasPartnerIdCol !== false && partnerId) insertRow.partner_id = partnerId;

      let { error: insErr } = await sb.from("ac_movements").insert(insertRow);
      if (insErr && isMissingPartnerColError(insErr)) {
        hasPartnerIdCol = false;
        delete insertRow.partner_id;
        ({ error: insErr } = await sb.from("ac_movements").insert(insertRow));
      }
      if (insErr) throw new Error(insErr.message);

      let summary = `Registró ${kind} (${moneyFmt(amount)})`;
      if (vehicleId) {
        const { data: v } = await sb.from("ac_vehicles").select("brand,model").eq("id", vehicleId).single();
        summary = `Cargó gasto ${subcategory || "Vehículo"} (${moneyFmt(amount)}) en ${v ? `${v.brand} ${v.model}` : "vehículo"}`;
      } else {
        const { data: b } = await sb.from("ac_boxes").select("name").eq("id", body.boxId).single();
        summary = `Registró ${kind} ${subcategory ? `(${subcategory}${partnerName ? ` · ${partnerName}` : ""}) ` : ""}${moneyFmt(amount)} en ${b?.name || "caja"}`;
      }
      await addAudit("movement", mvId, "create", summary, user);
      return { ok: true, id: mvId, state: await fetchFullState() };
    }

    const movM = pathname.match(/^\/api\/movements\/([^/]+)$/);
    if (movM && method === "PUT") {
      const mvId = decodeURIComponent(movM[1]);
      const { data: ex } = await sb.from("ac_movements").select("*").eq("id", mvId).single();
      if (!ex) throw new Error("Movimiento no encontrado.");
      const amount = round2(body.amount);
      if (amount <= 0) throw new Error("El monto debe ser mayor a cero.");
      const kind = ex.kind;
      const vehicleId = kind === "egreso" && body.vehicleId ? String(body.vehicleId) : null;
      const subcategory = String(body.subcategory || "").trim();
      let category = ex.category;
      if (kind === "ingreso") category = subcategory.toLowerCase() === "aporte de socio" ? "aporte" : "ingreso_general";
      else if (vehicleId) category = "gasto_vehiculo";
      else if (subcategory.toLowerCase() === "retiro de socio") category = "retiro";
      else category = "gasto_general";

      const isPartnerMove = category === "aporte" || category === "retiro";
      const partnerId = isPartnerMove ? (String(body.partnerId || "").trim() || ex.partner_id || user.id) : null;
      let partnerName = "";
      if (partnerId) {
        const { data: pu } = await sb.from("ac_users").select("name").eq("id", partnerId).single();
        partnerName = pu?.name || partnerId;
      }

      const description = isPartnerMove
        ? formatPartnerDescription(body.description, subcategory || ex.subcategory, partnerName)
        : (String(body.description || "").trim() || subcategory || ex.description);
      const updRow = {
        date: String(body.date || ex.date), category, subcategory, description, amount,
        box_id: String(body.boxId || ex.box_id), vehicle_id: vehicleId, updated_by: user.id, updated_at: ts
      };
      if (hasPartnerIdCol !== false) updRow.partner_id = partnerId;

      let { error: updErr } = await sb.from("ac_movements").update(updRow).eq("id", mvId);
      if (updErr && isMissingPartnerColError(updErr)) {
        hasPartnerIdCol = false;
        delete updRow.partner_id;
        ({ error: updErr } = await sb.from("ac_movements").update(updRow).eq("id", mvId));
      }
      if (updErr) throw new Error(updErr.message);

      await addAudit("movement", mvId, "update", `Editó movimiento "${description}" (${moneyFmt(amount)})`, user);
      return { ok: true, state: await fetchFullState() };
    }

    if (movM && method === "DELETE") {
      const mvId = decodeURIComponent(movM[1]);
      const { data: ex } = await sb.from("ac_movements").select("*").eq("id", mvId).single();
      if (!ex) throw new Error("Movimiento no encontrado.");
      if (ex.transfer_pair_id) await sb.from("ac_movements").delete().eq("transfer_pair_id", ex.transfer_pair_id);
      else await sb.from("ac_movements").delete().eq("id", mvId);
      if (ex.installment_id) {
        try {
          await sb.from("ac_installments").update({
            status: "pendiente", paid_amount: 0, paid_date: null, box_id: null, updated_by: user.id, updated_at: ts
          }).eq("id", ex.installment_id);
        } catch (_) {}
      }
      await addAudit("movement", mvId, "delete", `Eliminó movimiento "${ex.description}" (${moneyFmt(ex.amount)})`, user);
      return { ok: true, state: await fetchFullState() };
    }

    // Installments (Cuotas)
    if (method === "POST" && pathname === "/api/installments") {
      const vehicleId = String(body.vehicleId || "");
      const { data: v } = await sb.from("ac_vehicles").select("id,brand,model,plate").eq("id", vehicleId).single();
      if (!v) throw new Error("Vehículo no encontrado.");
      const direction = body.direction === "pagar" ? "pagar" : "cobrar";
      const notes = String(body.notes || "").trim();

      let rowsToInsert = [];
      if (body.plan && Number(body.plan.count) > 0) {
        rowsToInsert = buildInstallmentSchedule(body.plan);
      } else {
        const amount = round2(body.amount);
        const dueDate = String(body.dueDate || todayISO());
        if (amount <= 0) throw new Error("Ingresá un monto válido para la cuota.");
        const { count: exCount } = await sb.from("ac_installments").select("id", { count: "exact", head: true }).eq("vehicle_id", vehicleId).eq("direction", direction);
        const existingCount = exCount || 0;
        const n = Number(body.installmentNumber) || (existingCount + 1);
        const tot = Number(body.totalInstallments) || Math.max(n, existingCount + 1);
        rowsToInsert = [{ installmentNumber: n, totalInstallments: tot, dueDate, amount }];
      }
      if (!rowsToInsert.length) throw new Error("Verificá la cantidad y el monto de las cuotas.");

      const instRows = rowsToInsert.map((r) => ({
        id: uid("inst"), vehicle_id: vehicleId, direction,
        installment_number: r.installmentNumber, total_installments: r.totalInstallments,
        due_date: r.dueDate, amount: r.amount, paid_amount: 0, status: "pendiente",
        notes, created_by: user.id, created_at: ts, updated_by: user.id, updated_at: ts
      }));
      const { error: iErr } = await sb.from("ac_installments").insert(instRows);
      if (iErr) {
        if (isMissingInstallmentsError(iErr)) {
          throw new Error("Falta actualizar Supabase para Cuotas. Tocá 'Actualizar base (Cuotas)' arriba.");
        }
        throw new Error(iErr.message);
      }
      await addAudit("installment", vehicleId, "create", `Agregó ${rowsToInsert.length} cuota(s) a ${direction === "cobrar" ? "cobrar" : "pagar"} en ${v.brand} ${v.model}`, user);
      return { ok: true, state: await fetchFullState() };
    }

    const instSettleM = pathname.match(/^\/api\/installments\/([^/]+)\/settle$/);
    if (instSettleM && method === "POST") {
      const instId = decodeURIComponent(instSettleM[1]);
      const { data: inst } = await sb.from("ac_installments").select("*").eq("id", instId).single();
      if (!inst) throw new Error("Cuota no encontrada.");
      if (inst.status !== "pendiente") throw new Error("Esta cuota ya fue registrada.");

      const boxId = String(body.boxId || "");
      const { data: bx } = await sb.from("ac_boxes").select("name").eq("id", boxId).single();
      if (!bx) throw new Error("Elegí una caja válida.");

      const { data: v } = await sb.from("ac_vehicles").select("brand,model,plate").eq("id", inst.vehicle_id).single();
      const paidAmount = round2(body.amount) > 0 ? round2(body.amount) : round2(inst.amount);
      const paidDate = String(body.date || todayISO());
      const isCobrar = inst.direction === "cobrar";
      const newStatus = isCobrar ? "cobrada" : "pagada";
      const kind = isCobrar ? "ingreso" : "egreso";
      const category = isCobrar ? "cobro_cuota_venta" : "pago_cuota_compra";
      const subcat = isCobrar ? "Cobro cuota venta" : "Pago cuota compra";
      const vehLabel = v ? `${v.brand} ${v.model}${v.plate ? ` (${v.plate})` : ""}` : "Vehículo";
      const description = String(body.description || "").trim() || `${isCobrar ? "Cobro" : "Pago"} cuota ${inst.installment_number}/${inst.total_installments} — ${vehLabel}`;
      const notes = body.notes !== undefined ? String(body.notes || "").trim() : (inst.notes || "");
      const mvId = uid("mv");

      const { error: mErr } = await sb.from("ac_movements").insert({
        id: mvId, date: paidDate, kind, category, subcategory: subcat, description, amount: paidAmount,
        box_id: boxId, vehicle_id: inst.vehicle_id, installment_id: inst.id,
        created_by: user.id, created_at: ts, updated_by: user.id, updated_at: ts
      });
      if (mErr) throw new Error(mErr.message);

      const { error: uErr } = await sb.from("ac_installments").update({
        status: newStatus, paid_amount: paidAmount, paid_date: paidDate, box_id: boxId, notes,
        updated_by: user.id, updated_at: ts
      }).eq("id", inst.id);
      if (uErr) throw new Error(uErr.message);

      await addAudit("installment", inst.id, "settle", `${isCobrar ? "Cobró" : "Pagó"} cuota ${inst.installment_number}/${inst.total_installments} de ${vehLabel} (${moneyFmt(paidAmount)}) en ${bx.name}`, user);
      return { ok: true, movementId: mvId, state: await fetchFullState() };
    }

    const instM = pathname.match(/^\/api\/installments\/([^/]+)$/);
    if (instM && method === "DELETE") {
      const instId = decodeURIComponent(instM[1]);
      const { data: inst } = await sb.from("ac_installments").select("*").eq("id", instId).single();
      if (!inst) throw new Error("Cuota no encontrada.");
      const { data: v } = await sb.from("ac_vehicles").select("brand,model").eq("id", inst.vehicle_id).single();
      await sb.from("ac_movements").delete().eq("installment_id", instId);
      await sb.from("ac_installments").delete().eq("id", instId);
      await addAudit("installment", instId, "delete", `Eliminó cuota ${inst.installment_number}/${inst.total_installments}${v ? ` de ${v.brand} ${v.model}` : ""}`, user);
      return { ok: true, state: await fetchFullState() };
    }

    // Boxes
    if (method === "POST" && pathname === "/api/boxes") {
      const name = String(body.name || "").trim();
      if (!name) throw new Error("Ingresá el nombre de la caja.");
      const boxId = uid("box");
      const type = String(body.type || "otro");
      const color = String(body.color || "#2563eb");
      await sb.from("ac_boxes").insert({ id: boxId, name, type, color, created_by: user.id, created_at: ts, updated_by: user.id, updated_at: ts });
      const initBal = round2(body.initialBalance);
      if (initBal > 0) {
        await sb.from("ac_movements").insert({
          id: uid("mv"), date: todayISO(), kind: "ingreso",
          category: type === "aporte" ? "aporte" : "saldo_inicial",
          subcategory: type === "aporte" ? "Aporte de socio" : "Saldo inicial",
          description: `Saldo inicial — ${name}`, amount: initBal, box_id: boxId,
          created_by: user.id, created_at: ts, updated_by: user.id, updated_at: ts
        });
      }
      await addAudit("box", boxId, "create", `Creó la caja "${name}"`, user);
      return { ok: true, id: boxId, state: await fetchFullState() };
    }

    const boxM = pathname.match(/^\/api\/boxes\/([^/]+)$/);
    if (boxM && method === "PUT") {
      const boxId = decodeURIComponent(boxM[1]);
      const name = String(body.name || "").trim();
      if (!name) throw new Error("El nombre no puede estar vacío.");
      await sb.from("ac_boxes").update({ name, type: body.type, color: body.color, updated_by: user.id, updated_at: ts }).eq("id", boxId);
      await addAudit("box", boxId, "update", `Editó la caja "${name}"`, user);
      return { ok: true, state: await fetchFullState() };
    }

    if (boxM && method === "DELETE") {
      const boxId = decodeURIComponent(boxM[1]);
      const { count: bCount } = await sb.from("ac_boxes").select("id", { count: "exact", head: true });
      if ((bCount || 0) <= 1) throw new Error("Necesitás mantener al menos una caja.");
      const { count: mCount } = await sb.from("ac_movements").select("id", { count: "exact", head: true }).eq("box_id", boxId);
      if ((mCount || 0) > 0) throw new Error(`No se puede eliminar porque tiene ${mCount} movimientos.`);
      const { data: bx } = await sb.from("ac_boxes").select("name").eq("id", boxId).single();
      await sb.from("ac_boxes").delete().eq("id", boxId);
      await addAudit("box", boxId, "delete", `Eliminó la caja "${bx?.name || ""}"`, user);
      return { ok: true, state: await fetchFullState() };
    }

    // Categories
    if (method === "POST" && pathname === "/api/categories") {
      const groupKey = String(body.groupKey || "");
      const name = String(body.name || "").trim();
      if (!name) throw new Error("Ingresá un nombre para la categoría.");
      const { data: existing } = await sb.from("ac_categories").select("name").eq("group_key", groupKey).ilike("name", name).limit(1);
      if (existing && existing.length) return { ok: true, name: existing[0].name, duplicate: true, state: await fetchFullState() };
      await sb.from("ac_categories").insert({ id: uid("cat"), group_key: groupKey, name, created_by: user.id });
      await addAudit("category", null, "create", `Agregó categoría "${name}"`, user);
      return { ok: true, name, duplicate: false, state: await fetchFullState() };
    }

    if (method === "DELETE" && pathname === "/api/categories") {
      const groupKey = String(body.groupKey || "");
      const name = String(body.name || "").trim();
      const { count } = await sb.from("ac_categories").select("id", { count: "exact", head: true }).eq("group_key", groupKey);
      if ((count || 0) <= 1) throw new Error("Debe quedar al menos una categoría.");
      await sb.from("ac_categories").delete().eq("group_key", groupKey).eq("name", name);
      await addAudit("category", null, "delete", `Quitó categoría "${name}"`, user);
      return { ok: true, state: await fetchFullState() };
    }

    // Reset empty / Reset demo / Import
    if (method === "POST" && pathname === "/api/reset-empty") {
      const { data: phs } = await sb.from("ac_vehicle_photos").select("storage_path");
      if (phs && phs.length) await sb.storage.from("vehicle-photos").remove(phs.map((p) => p.storage_path));
      try { await sb.from("ac_installments").delete().neq("id", ""); } catch (_) {}
      await sb.from("ac_vehicle_photos").delete().neq("id", "");
      await sb.from("ac_movements").delete().neq("id", "");
      await sb.from("ac_vehicles").delete().neq("id", "");
      await sb.from("ac_boxes").delete().neq("id", "");
      await sb.from("ac_categories").delete().neq("id", "");
      await sb.from("ac_audit_log").delete().gte("id", 0);

      await sb.from("ac_boxes").insert(DEFAULT_BOXES.map((b) => ({ ...b, created_by: user.id, updated_by: user.id })));
      const catRows = [];
      for (const [gk, list] of Object.entries(DEFAULT_CATEGORIES)) {
        for (const name of list) catRows.push({ id: uid("cat"), group_key: gk, name, created_by: user.id });
      }
      await sb.from("ac_categories").insert(catRows);
      await addAudit("system", null, "update", "Dejó la base en cero lista para usar", user);
      return { ok: true, state: await fetchFullState() };
    }

    if (method === "POST" && pathname === "/api/reset-demo") {
      await request("POST", "/api/reset-empty", {}, headers);
      const daysAgo = (n) => {
        const d = new Date(); d.setDate(d.getDate() - n);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      };
      await sb.from("ac_vehicles").insert([
        { id: "veh_hilux", status: "disponible", brand: "Toyota", model: "Hilux", version: "SRX 2.8 TDI 4x4 AT", year: 2022, km: 68500, plate: "AF412KR", type: "Pickup / 4x4", color: "Blanco Perlado", fuel: "Diésel", transmission: "Automática", doors: "4", engine_number: "1GD-8845120", chassis_number: "8AJHA8CD5N1249081", purchase_date: daysAgo(26), purchase_price: 28500000, seller_name: "Martín Gómez", suggested_price: 33900000, docs_json: { t08: true, titulo: true, cedula: true, verificacion: true, libreDeuda: true, vtv: true, informeDominio: true }, notes: "Única mano, servicios oficiales.", created_by: "alfredo", updated_by: "alfredo" },
        { id: "veh_golf", status: "disponible", brand: "Volkswagen", model: "Golf", version: "Highline 1.4 TSI DSG", year: 2019, km: 74200, plate: "AD891MP", type: "Auto", color: "Gris Platino", fuel: "Nafta", transmission: "Secuencial / DSG", doors: "5", engine_number: "CZC-441028", chassis_number: "3VW2B7AJ9KM018344", purchase_date: daysAgo(19), purchase_price: 14800000, seller_name: "Lucía Fernández", suggested_price: 17900000, docs_json: { t08: true, titulo: true, cedula: true, verificacion: true, libreDeuda: true, vtv: false, informeDominio: true }, notes: "Dos juegos de llaves.", created_by: "agustin", updated_by: "agustin" },
        { id: "veh_208", status: "vendido", brand: "Peugeot", model: "208", version: "Feline 1.6 Tiptronic", year: 2021, km: 49300, plate: "AE731NT", type: "Auto", color: "Blanco Nacre", fuel: "Nafta", transmission: "Automática", doors: "5", engine_number: "EC5-774120", chassis_number: "8ADUHNFH1MG045198", purchase_date: daysAgo(58), purchase_price: 15800000, suggested_price: 19400000, docs_json: { t08: true, titulo: true, cedula: true, verificacion: true, libreDeuda: true, vtv: true, informeDominio: true }, sale_date: daysAgo(21), sale_price: 19200000, buyer_name: "Sofía Ramírez", created_by: "alfredo", updated_by: "agustin" }
      ]);
      await sb.from("ac_movements").insert([
        { id: uid("mv"), date: daysAgo(65), kind: "ingreso", category: "aporte", subcategory: "Aporte de socio", description: "Aporte inicial Alfredo", amount: 50000000, box_id: "box_aporte_alfredo", created_by: "alfredo", updated_by: "alfredo" },
        { id: uid("mv"), date: daysAgo(65), kind: "ingreso", category: "aporte", subcategory: "Aporte de socio", description: "Aporte inicial Agustín", amount: 50000000, box_id: "box_aporte_agustin", created_by: "agustin", updated_by: "agustin" },
        { id: uid("mv"), date: daysAgo(64), kind: "egreso", category: "transferencia", subcategory: "Transferencia", description: "Fondeo Efectivo", amount: 65000000, box_id: "box_aporte_alfredo", transfer_pair_id: "tr_d1", created_by: "alfredo", updated_by: "alfredo" },
        { id: uid("mv"), date: daysAgo(64), kind: "ingreso", category: "transferencia", subcategory: "Transferencia", description: "Fondeo Efectivo", amount: 65000000, box_id: "box_efectivo", transfer_pair_id: "tr_d1", created_by: "alfredo", updated_by: "alfredo" },
        { id: uid("mv"), date: daysAgo(58), kind: "egreso", category: "compra_vehiculo", subcategory: "Compra", description: "Compra Peugeot 208 (AE731NT)", amount: 15800000, box_id: "box_efectivo", vehicle_id: "veh_208", created_by: "alfredo", updated_by: "alfredo" },
        { id: uid("mv"), date: daysAgo(54), kind: "egreso", category: "gasto_vehiculo", subcategory: "Mecánica", description: "Service completo", amount: 320000, box_id: "box_efectivo", vehicle_id: "veh_208", created_by: "agustin", updated_by: "agustin" },
        { id: uid("mv"), date: daysAgo(21), kind: "ingreso", category: "venta_vehiculo", subcategory: "Venta", description: "Venta Peugeot 208 (AE731NT)", amount: 19200000, box_id: "box_efectivo", vehicle_id: "veh_208", created_by: "agustin", updated_by: "agustin" },
        { id: uid("mv"), date: daysAgo(26), kind: "egreso", category: "compra_vehiculo", subcategory: "Compra", description: "Compra Toyota Hilux (AF412KR)", amount: 28500000, box_id: "box_efectivo", vehicle_id: "veh_hilux", created_by: "alfredo", updated_by: "alfredo" },
        { id: uid("mv"), date: daysAgo(19), kind: "egreso", category: "compra_vehiculo", subcategory: "Compra", description: "Compra VW Golf (AD891MP)", amount: 14800000, box_id: "box_efectivo", vehicle_id: "veh_golf", created_by: "agustin", updated_by: "agustin" }
      ]);
      await addAudit("system", null, "update", "Cargó vehículos de ejemplo", user);
      return { ok: true, state: await fetchFullState() };
    }

    if (method === "POST" && pathname === "/api/backup/import") {
      const backup = body.data;
      if (!backup || !Array.isArray(backup.boxes) || !Array.isArray(backup.vehicles) || !Array.isArray(backup.movements)) {
        throw new Error("Archivo de respaldo inválido.");
      }
      const { data: phs } = await sb.from("ac_vehicle_photos").select("storage_path");
      if (phs && phs.length) await sb.storage.from("vehicle-photos").remove(phs.map((p) => p.storage_path));
      try { await sb.from("ac_installments").delete().neq("id", ""); } catch (_) {}
      await sb.from("ac_vehicle_photos").delete().neq("id", "");
      await sb.from("ac_movements").delete().neq("id", "");
      await sb.from("ac_vehicles").delete().neq("id", "");
      await sb.from("ac_boxes").delete().neq("id", "");
      await sb.from("ac_categories").delete().neq("id", "");

      if (backup.boxes.length) {
        await sb.from("ac_boxes").insert(backup.boxes.map((b) => ({
          id: b.id || uid("box"), name: b.name, type: b.type || "otro", color: b.color || "#2563eb",
          created_by: b.createdBy || user.id, updated_by: b.updatedBy || user.id
        })));
      }
      const cats = backup.categories || DEFAULT_CATEGORIES;
      const catRows = [];
      for (const gk of ["vehicleExpense", "generalExpense", "generalIncome"]) {
        for (const cName of (cats[gk] || DEFAULT_CATEGORIES[gk])) {
          catRows.push({ id: uid("cat"), group_key: gk, name: cName, created_by: user.id });
        }
      }
      if (catRows.length) await sb.from("ac_categories").upsert(catRows, { onConflict: "group_key,name" });

      for (const v of backup.vehicles) {
        const vid = v.id || uid("veh");
        await sb.from("ac_vehicles").insert({
          id: vid, status: v.status || "disponible", brand: v.brand, model: v.model, version: v.version || "",
          year: v.year || new Date().getFullYear(), km: v.km || 0, plate: v.plate || "", type: v.type || "Auto",
          color: v.color || "", fuel: v.fuel || "Nafta", transmission: v.transmission || "Manual", doors: String(v.doors || "5"),
          engine_number: v.engineNumber || "", chassis_number: v.chassisNumber || "",
          purchase_date: v.purchaseDate || todayISO(), purchase_price: round2(v.purchasePrice),
          seller_name: v.sellerName || "", seller_phone: v.sellerPhone || "",
          suggested_price: round2(v.suggestedPrice), usd_ref: round2(v.usdRef),
          docs_json: v.docs || {}, notes: v.notes || "",
          sale_date: v.saleDate || null, sale_price: v.salePrice ?? null,
          buyer_name: v.buyerName || null, buyer_dni: v.buyerDni || null, buyer_phone: v.buyerPhone || null, sale_notes: v.saleNotes || null,
          created_by: v.createdBy || user.id, updated_by: v.updatedBy || user.id
        });
        if (Array.isArray(v.photos)) {
          for (let i = 0; i < v.photos.length; i++) {
            const ph = v.photos[i];
            if (ph.dataUrl) {
              const up = await uploadPhotoToSupabase(vid, ph);
              if (up) {
                await sb.from("ac_vehicle_photos").insert({
                  id: up.id, vehicle_id: vid, storage_path: up.storagePath,
                  public_url: up.publicUrl, original_name: up.originalName, sort_order: i, created_by: ph.createdBy || user.id
                });
              }
            }
          }
        }
      }
      if (backup.movements.length) {
        const movRows = backup.movements.map((m) => {
          const row = {
            id: m.id || uid("mv"), date: m.date || todayISO(), kind: m.kind, category: m.category,
            subcategory: m.subcategory || "", description: m.description || "", amount: round2(m.amount),
            box_id: m.boxId, vehicle_id: m.vehicleId || null, installment_id: m.installmentId || null,
            transfer_pair_id: m.transferPairId || null, group_id: m.groupId || null,
            created_by: m.createdBy || user.id, updated_by: m.updatedBy || user.id
          };
          if (hasPartnerIdCol !== false && m.partnerId) row.partner_id = m.partnerId;
          return row;
        });
        let { error: bmErr } = await sb.from("ac_movements").insert(movRows);
        if (bmErr && isMissingPartnerColError(bmErr)) {
          hasPartnerIdCol = false;
          movRows.forEach((r) => { delete r.partner_id; });
          await sb.from("ac_movements").insert(movRows);
        }
      }
      if (Array.isArray(backup.installments) && backup.installments.length) {
        try {
          await sb.from("ac_installments").insert(backup.installments.map((inst) => ({
            id: inst.id || uid("inst"), vehicle_id: inst.vehicleId, direction: inst.direction || "cobrar",
            installment_number: inst.installmentNumber || 1, total_installments: inst.totalInstallments || 1,
            due_date: inst.dueDate || todayISO(), amount: round2(inst.amount), paid_amount: round2(inst.paidAmount),
            status: inst.status || "pendiente", paid_date: inst.paidDate || null, box_id: inst.boxId || null,
            notes: inst.notes || "", created_by: inst.createdBy || user.id, updated_by: inst.updatedBy || user.id
          })));
        } catch (_) {}
      }
      await addAudit("backup", null, "update", "Restauró respaldo JSON", user);
      return { ok: true, state: await fetchFullState() };
    }

    throw new Error(`Acción no soportada: ${method} ${pathname}`);
  }

  async function testConnection(url, key) {
    const cleanUrl = String(url || "").trim().replace(/\/rest\/v1\/?.*$/i, "").replace(/\/+$/, "");
    const cleanKey = String(key || "").trim();
    if (!cleanUrl.startsWith("https://") || !cleanKey) {
      throw new Error("Pegá la URL (https://...) y la clave Anon Public de Supabase.");
    }
    const client = window.supabase.createClient(cleanUrl, cleanKey);
    const { error } = await client.from("ac_boxes").select("id").limit(1);
    if (error) {
      if (error.message && error.message.toLowerCase().includes("does not exist")) {
        throw new Error("Conectó con Supabase, pero falta ejecutar el código SQL (Paso 1) en SQL Editor.");
      }
      throw new Error(error.message || "No se pudo conectar con Supabase.");
    }
    localStorage.setItem(SB_CFG_KEY, JSON.stringify({ url: cleanUrl, key: cleanKey }));
    sbCfg = { url: cleanUrl, key: cleanKey };
    sbClient = client;
    return true;
  }

  function buildShareLink() {
    const cfg = readSavedConfig();
    if (!cfg) return window.location.href;
    const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(cfg))));
    const base = window.location.origin + window.location.pathname;
    return `${base}?cfg=${encodeURIComponent(encoded)}`;
  }

  window.AutoCajaSupabase = {
    SETUP_SQL_TEXT,
    INSTALLMENTS_MIGRATION_SQL,
    getConfig: readSavedConfig,
    clearConfig: () => {
      localStorage.removeItem(SB_CFG_KEY);
      sbClient = null;
      sbCfg = null;
    },
    testConnection,
    buildShareLink,
    fetchFullState,
    connectRealtime,
    request
  };
})();
