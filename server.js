"use strict";

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");

// =============================================================================
// CONFIGURATION & PATHS
// =============================================================================
const PORT = parseInt(process.env.PORT || "3000", 10);
const HOST = process.env.HOST || "0.0.0.0";
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, "data"));
const UPLOADS_DIR = path.join(DATA_DIR, "uploads");
const PUBLIC_DIR = path.join(__dirname, "public");
const DB_PATH = path.join(DATA_DIR, "autocaja.db");

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// =============================================================================
// DEFAULTS & CONSTANTS
// =============================================================================
const DEFAULT_USERS = [
  { id: "alfredo", name: "Alfredo Rau", initials: "AR", color: "#d97706" },
  { id: "agustin", name: "Agustín Moggia", initials: "AM", color: "#0284c7" }
];

const DEFAULT_BOXES = [
  { id: "box_efectivo", name: "Efectivo", type: "efectivo", color: "#16a34a" },
  { id: "box_mp_agustin", name: "MP Agustín", type: "billetera", color: "#0284c7" },
  { id: "box_mp_alfredo", name: "MP Alfredo", type: "billetera", color: "#2563eb" },
  { id: "box_aporte_alfredo", name: "Aporte Alfredo", type: "aporte", color: "#d97706" },
  { id: "box_aporte_agustin", name: "Aporte Agustín", type: "aporte", color: "#ea580c" }
];

const DEFAULT_CATEGORIES = {
  vehicleExpense: [
    "Mecánica",
    "Chapa y Pintura",
    "Electricidad",
    "Cubiertas / Alineación",
    "Estética / Lavado / Pulido",
    "Gestoría / Transferencia",
    "Verificación / VTV",
    "Patentes / Multas",
    "Repuestos / Accesorios",
    "Combustible / Traslado",
    "Comisión",
    "Otros"
  ],
  generalExpense: [
    "Alquiler local",
    "Servicios (Luz / Gas / Internet)",
    "Publicidad / Portales",
    "Sueldos / Jornales",
    "Impuestos / Contador",
    "Insumos de oficina / limpieza",
    "Retiro de socio",
    "Otros gastos generales"
  ],
  generalIncome: [
    "Aporte de socio",
    "Comisión / Consignación",
    "Intereses / Rendimientos MP",
    "Reintegro",
    "Otros ingresos"
  ]
};

// =============================================================================
// UTILITIES
// =============================================================================
const uid = (prefix = "id") => `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const nowISO = () => new Date().toISOString();
const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

function hashPin(pin) {
  return crypto.createHash("sha256").update(`autocaja:${String(pin)}`).digest("hex");
}

function moneyFmt(n) {
  const v = Number(n) || 0;
  return `$ ${Math.abs(v).toLocaleString("es-AR", { maximumFractionDigits: 2 })}`;
}

function saveBase64PhotoToDisk(photoInput) {
  const dataUrl = typeof photoInput === "string" ? photoInput : photoInput?.dataUrl;
  if (!dataUrl || typeof dataUrl !== "string") return null;
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  const mime = match[1].toLowerCase();
  const ext = mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : "jpg";
  const buf = Buffer.from(match[2], "base64");
  if (buf.length > 8 * 1024 * 1024) {
    throw new Error("La imagen supera el máximo de 8 MB.");
  }
  const photoId = uid("ph");
  const filename = `${photoId}.${ext}`;
  fs.writeFileSync(path.join(UPLOADS_DIR, filename), buf);
  return {
    id: photoId,
    filename,
    originalName: String(photoInput?.name || filename).slice(0, 140)
  };
}

function deletePhotoFile(filename) {
  if (!filename) return;
  const safeName = path.basename(filename);
  const full = path.join(UPLOADS_DIR, safeName);
  try {
    if (fs.existsSync(full)) fs.unlinkSync(full);
  } catch (_) {}
}

// =============================================================================
// DATABASE INITIALIZATION
// =============================================================================
const db = new DatabaseSync(DB_PATH);
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    initials TEXT NOT NULL,
    color TEXT NOT NULL,
    pin_hash TEXT
  );

  CREATE TABLE IF NOT EXISTS boxes (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    color TEXT NOT NULL,
    created_by TEXT,
    created_at TEXT,
    updated_by TEXT,
    updated_at TEXT
  );

  CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    group_key TEXT NOT NULL,
    name TEXT NOT NULL,
    created_by TEXT,
    created_at TEXT,
    UNIQUE(group_key, name)
  );

  CREATE TABLE IF NOT EXISTS vehicles (
    id TEXT PRIMARY KEY,
    status TEXT NOT NULL DEFAULT 'disponible',
    brand TEXT NOT NULL,
    model TEXT NOT NULL,
    version TEXT DEFAULT '',
    year INTEGER,
    km INTEGER DEFAULT 0,
    plate TEXT DEFAULT '',
    type TEXT DEFAULT 'Auto',
    color TEXT DEFAULT '',
    fuel TEXT DEFAULT 'Nafta',
    transmission TEXT DEFAULT 'Manual',
    doors TEXT DEFAULT '5',
    engine_number TEXT DEFAULT '',
    chassis_number TEXT DEFAULT '',
    purchase_date TEXT,
    purchase_price REAL NOT NULL DEFAULT 0,
    seller_name TEXT DEFAULT '',
    seller_phone TEXT DEFAULT '',
    suggested_price REAL NOT NULL DEFAULT 0,
    usd_ref REAL NOT NULL DEFAULT 0,
    docs_json TEXT NOT NULL DEFAULT '{}',
    notes TEXT DEFAULT '',
    sale_date TEXT,
    sale_price REAL,
    buyer_name TEXT,
    buyer_dni TEXT,
    buyer_phone TEXT,
    sale_notes TEXT,
    created_by TEXT,
    created_at TEXT,
    updated_by TEXT,
    updated_at TEXT
  );

  CREATE TABLE IF NOT EXISTS vehicle_photos (
    id TEXT PRIMARY KEY,
    vehicle_id TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    filename TEXT NOT NULL,
    original_name TEXT DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_by TEXT,
    created_at TEXT
  );

  CREATE TABLE IF NOT EXISTS movements (
    id TEXT PRIMARY KEY,
    date TEXT NOT NULL,
    kind TEXT NOT NULL,
    category TEXT NOT NULL,
    subcategory TEXT DEFAULT '',
    description TEXT NOT NULL,
    amount REAL NOT NULL,
    box_id TEXT NOT NULL,
    vehicle_id TEXT,
    installment_id TEXT,
    transfer_pair_id TEXT,
    group_id TEXT,
    created_by TEXT,
    created_at TEXT,
    updated_by TEXT,
    updated_at TEXT
  );

  CREATE TABLE IF NOT EXISTS installments (
    id TEXT PRIMARY KEY,
    vehicle_id TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    direction TEXT NOT NULL,
    installment_number INTEGER NOT NULL DEFAULT 1,
    total_installments INTEGER NOT NULL DEFAULT 1,
    due_date TEXT NOT NULL,
    amount REAL NOT NULL,
    paid_amount REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'pendiente',
    paid_date TEXT,
    box_id TEXT,
    notes TEXT DEFAULT '',
    created_by TEXT,
    created_at TEXT,
    updated_by TEXT,
    updated_at TEXT
  );

  CREATE TABLE IF NOT EXISTS audit_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    entity_type TEXT NOT NULL,
    entity_id TEXT,
    action TEXT NOT NULL,
    summary TEXT NOT NULL,
    user_id TEXT NOT NULL,
    user_name TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_movements_box ON movements(box_id);
  CREATE INDEX IF NOT EXISTS idx_movements_vehicle ON movements(vehicle_id);
  CREATE INDEX IF NOT EXISTS idx_movements_date ON movements(date);
  CREATE INDEX IF NOT EXISTS idx_photos_vehicle ON vehicle_photos(vehicle_id);
  CREATE INDEX IF NOT EXISTS idx_installments_veh ON installments(vehicle_id);
  CREATE INDEX IF NOT EXISTS idx_installments_status ON installments(status, due_date);
  CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_log(id DESC);
`);

try { db.exec("ALTER TABLE movements ADD COLUMN installment_id TEXT"); } catch (_) {}
try { db.exec("ALTER TABLE movements ADD COLUMN partner_id TEXT"); } catch (_) {}

function getMeta(key, fallback = null) {
  const row = db.prepare("SELECT value FROM meta WHERE key = ?").get(key);
  return row ? row.value : fallback;
}

function setMeta(key, value) {
  db.prepare("INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(key, String(value));
}

function getRevision() {
  return parseInt(getMeta("revision", "1"), 10) || 1;
}

function bumpRevision() {
  const next = getRevision() + 1;
  setMeta("revision", next);
  return next;
}

function ensureUsersSeeded() {
  const ins = db.prepare("INSERT OR IGNORE INTO users (id, name, initials, color, pin_hash) VALUES (?, ?, ?, ?, NULL)");
  for (const u of DEFAULT_USERS) {
    ins.run(u.id, u.name, u.initials, u.color);
  }
}

function seedDefaultBoxesAndCategories(userId = "alfredo") {
  const ts = nowISO();
  const insBox = db.prepare("INSERT OR IGNORE INTO boxes (id, name, type, color, created_by, created_at, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
  for (const b of DEFAULT_BOXES) {
    insBox.run(b.id, b.name, b.type, b.color, userId, ts, userId, ts);
  }
  const insCat = db.prepare("INSERT OR IGNORE INTO categories (id, group_key, name, created_by, created_at) VALUES (?, ?, ?, ?, ?)");
  for (const [groupKey, names] of Object.entries(DEFAULT_CATEGORIES)) {
    for (const name of names) {
      insCat.run(uid("cat"), groupKey, name, userId, ts);
    }
  }
}

function seedDemoData() {
  const ts = nowISO();
  const daysAgo = (n) => {
    const d = new Date();
    d.setDate(d.getDate() - n);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };

  db.exec("DELETE FROM installments; DELETE FROM vehicle_photos; DELETE FROM movements; DELETE FROM vehicles; DELETE FROM boxes; DELETE FROM categories; DELETE FROM audit_log;");
  seedDefaultBoxesAndCategories("alfredo");

  const insVeh = db.prepare(`
    INSERT INTO vehicles (
      id, status, brand, model, version, year, km, plate, type, color, fuel, transmission, doors,
      engine_number, chassis_number, purchase_date, purchase_price, seller_name, seller_phone,
      suggested_price, usd_ref, docs_json, notes, sale_date, sale_price, buyer_name, buyer_dni,
      buyer_phone, sale_notes, created_by, created_at, updated_by, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const demoVehicles = [
    ["veh_hilux", "disponible", "Toyota", "Hilux", "SRX 2.8 TDI 4x4 AT", 2022, 68500, "AF412KR", "Pickup / 4x4", "Blanco Perlado", "Diésel", "Automática", "4", "1GD-8845120", "8AJHA8CD5N1249081", daysAgo(26), 28500000, "Martín Gómez", "11 5432-8910", 33900000, 28500, JSON.stringify({ t08: true, titulo: true, cedula: true, verificacion: true, libreDeuda: true, vtv: true, informeDominio: true }), "Única mano, servicios oficiales en Toyota hasta los 60.000 km.", null, null, null, null, null, null, "alfredo", ts, "alfredo", ts],
    ["veh_golf", "disponible", "Volkswagen", "Golf", "Highline 1.4 TSI DSG", 2019, 74200, "AD891MP", "Auto", "Gris Platino", "Nafta", "Secuencial / DSG", "5", "CZC-441028", "3VW2B7AJ9KM018344", daysAgo(19), 14800000, "Lucía Fernández", "351 678-2341", 17900000, 15000, JSON.stringify({ t08: true, titulo: true, cedula: true, verificacion: true, libreDeuda: true, vtv: false, informeDominio: true }), "Dos juegos de llaves y manuales. Falta renovar VTV.", null, null, null, null, null, null, "agustin", ts, "agustin", ts],
    ["veh_cronos", "disponible", "Fiat", "Cronos", "Precision 1.3 GSE", 2023, 28400, "AG204LX", "Auto", "Rojo Montecarlo", "Nafta", "Manual", "4", "463480-90127", "8AP359A14PU104922", daysAgo(12), 12600000, "Concesionaria del Sur", "11 4901-7720", 15200000, 12800, JSON.stringify({ t08: true, titulo: true, cedula: true, verificacion: false, libreDeuda: true, vtv: true, informeDominio: true }), "Impecable estado, cubiertas al 85%.", null, null, null, null, null, null, "agustin", ts, "agustin", ts],
    ["veh_ranger", "disponible", "Ford", "Ranger", "XLT 3.2 TDCi 4x4 MT", 2018, 128000, "AC517BV", "Pickup / 4x4", "Azul Aurora", "Diésel", "Manual", "4", "SA2J-993104", "8AFAR23L0JJ112987", daysAgo(34), 16900000, "Estancia Los Álamos SRL", "249 455-1209", 21500000, 18000, JSON.stringify({ t08: true, titulo: true, cedula: true, verificacion: true, libreDeuda: false, vtv: true, informeDominio: true }), "Distribución y embrague completo hecho al ingresar.", null, null, null, null, null, null, "alfredo", ts, "alfredo", ts],
    ["veh_208", "vendido", "Peugeot", "208", "Feline 1.6 Tiptronic", 2021, 49300, "AE731NT", "Auto", "Blanco Nacre", "Nafta", "Automática", "5", "EC5-774120", "8ADUHNFH1MG045198", daysAgo(58), 15800000, "Diego Morales", "11 6110-4432", 19400000, 16200, JSON.stringify({ t08: true, titulo: true, cedula: true, verificacion: true, libreDeuda: true, vtv: true, informeDominio: true }), "Techo panorámico, cámara 360°.", daysAgo(21), 19200000, "Sofía Ramírez", "36.842.190", "11 5882-1930", "Entregó $14.2M efectivo + $5M MP Agustín.", "alfredo", ts, "agustin", ts],
    ["veh_cruze", "vendido", "Chevrolet", "Cruze", "LTZ 1.4 Turbo AT", 2020, 62000, "AE305JP", "Auto", "Negro", "Nafta", "Automática", "4", "LE2-558290", "8AGBN69T0LR109844", daysAgo(45), 16500000, "Carlos Pereyra", "11 3229-0871", 20400000, 17000, JSON.stringify({ t08: true, titulo: true, cedula: true, verificacion: true, libreDeuda: true, vtv: true, informeDominio: true }), "Interior cuero impecable.", daysAgo(8), 20100000, "Federico López", "33.109.442", "11 4099-6521", "Abonó $13.6M efectivo + $6.5M MP Alfredo.", "agustin", ts, "alfredo", ts]
  ];
  for (const r of demoVehicles) insVeh.run(...r);

  const insMov = db.prepare(`
    INSERT INTO movements (id, date, kind, category, subcategory, description, amount, box_id, vehicle_id, transfer_pair_id, group_id, created_by, created_at, updated_by, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const mv = (id, date, kind, cat, sub, desc, amt, box, veh = null, tr = null, grp = null, usr = "alfredo") => {
    insMov.run(id, date, kind, cat, sub, desc, amt, box, veh, tr, grp, usr, ts, usr, ts);
  };

  mv("mv_ap_alf", daysAgo(65), "ingreso", "aporte", "Aporte de socio", "Capital inicial aportado por Alfredo", 50000000, "box_aporte_alfredo", null, null, null, "alfredo");
  mv("mv_ap_agu", daysAgo(65), "ingreso", "aporte", "Aporte de socio", "Capital inicial aportado por Agustín", 50000000, "box_aporte_agustin", null, null, null, "agustin");

  mv("mv_tr1_o", daysAgo(64), "egreso", "transferencia", "Transferencia", "Fondeo caja Efectivo desde Aporte Alfredo", 41000000, "box_aporte_alfredo", null, "tr_1", null, "alfredo");
  mv("mv_tr1_d", daysAgo(64), "ingreso", "transferencia", "Transferencia", "Ingreso desde Aporte Alfredo", 41000000, "box_efectivo", null, "tr_1", null, "alfredo");
  mv("mv_tr2_o", daysAgo(64), "egreso", "transferencia", "Transferencia", "Fondeo caja Efectivo desde Aporte Agustín", 40000000, "box_aporte_agustin", null, "tr_2", null, "agustin");
  mv("mv_tr2_d", daysAgo(64), "ingreso", "transferencia", "Transferencia", "Ingreso desde Aporte Agustín", 40000000, "box_efectivo", null, "tr_2", null, "agustin");
  mv("mv_tr3_o", daysAgo(63), "egreso", "transferencia", "Transferencia", "Fondeo MP Agustín", 4000000, "box_aporte_agustin", null, "tr_3", null, "agustin");
  mv("mv_tr3_d", daysAgo(63), "ingreso", "transferencia", "Transferencia", "Ingreso desde Aporte Agustín", 4000000, "box_mp_agustin", null, "tr_3", null, "agustin");
  mv("mv_tr4_o", daysAgo(63), "egreso", "transferencia", "Transferencia", "Fondeo MP Alfredo", 2500000, "box_aporte_alfredo", null, "tr_4", null, "alfredo");
  mv("mv_tr4_d", daysAgo(63), "ingreso", "transferencia", "Transferencia", "Ingreso desde Aporte Alfredo", 2500000, "box_mp_alfredo", null, "tr_4", null, "alfredo");

  // 208
  mv("mv_208_c", daysAgo(58), "egreso", "compra_vehiculo", "Compra", "Compra Peugeot 208 Feline (AE731NT)", 15800000, "box_efectivo", "veh_208", null, null, "alfredo");
  mv("mv_208_g1", daysAgo(54), "egreso", "gasto_vehiculo", "Mecánica", "Service completo aceite y filtros", 320000, "box_mp_agustin", "veh_208", null, null, "agustin");
  mv("mv_208_g2", daysAgo(49), "egreso", "gasto_vehiculo", "Estética / Lavado / Pulido", "Abrillantado y limpieza tapizados", 160000, "box_efectivo", "veh_208", null, null, "alfredo");
  mv("mv_208_g3", daysAgo(44), "egreso", "gasto_vehiculo", "Gestoría / Transferencia", "Informe de dominio y verificación policial", 100000, "box_mp_alfredo", "veh_208", null, null, "alfredo");
  mv("mv_208_v1", daysAgo(21), "ingreso", "venta_vehiculo", "Venta", "Venta Peugeot 208 Feline (AE731NT) — Efectivo", 14200000, "box_efectivo", "veh_208", null, "grp_v208", "agustin");
  mv("mv_208_v2", daysAgo(21), "ingreso", "venta_vehiculo", "Venta", "Venta Peugeot 208 Feline (AE731NT) — MP Agustín", 5000000, "box_mp_agustin", "veh_208", null, "grp_v208", "agustin");

  // Cruze
  mv("mv_crz_c", daysAgo(45), "egreso", "compra_vehiculo", "Compra", "Compra Chevrolet Cruze LTZ (AE305JP)", 16500000, "box_efectivo", "veh_cruze", null, null, "agustin");
  mv("mv_crz_g1", daysAgo(40), "egreso", "gasto_vehiculo", "Cubiertas / Alineación", "2 cubiertas delanteras + alineación y balanceo", 450000, "box_efectivo", "veh_cruze", null, null, "agustin");
  mv("mv_crz_g2", daysAgo(35), "egreso", "gasto_vehiculo", "Chapa y Pintura", "Reparación y pintura paragolpes trasero", 340000, "box_mp_alfredo", "veh_cruze", null, null, "alfredo");
  mv("mv_crz_v1", daysAgo(8), "ingreso", "venta_vehiculo", "Venta", "Venta Chevrolet Cruze LTZ (AE305JP) — Efectivo", 13600000, "box_efectivo", "veh_cruze", null, "grp_vcrz", "alfredo");
  mv("mv_crz_v2", daysAgo(8), "ingreso", "venta_vehiculo", "Venta", "Venta Chevrolet Cruze LTZ (AE305JP) — MP Alfredo", 6500000, "box_mp_alfredo", "veh_cruze", null, "grp_vcrz", "alfredo");

  // Ranger
  mv("mv_rng_c1", daysAgo(34), "egreso", "compra_vehiculo", "Compra", "Compra Ford Ranger XLT (AC517BV) — Efectivo", 14900000, "box_efectivo", "veh_ranger", null, "grp_crng", "alfredo");
  mv("mv_rng_c2", daysAgo(34), "egreso", "compra_vehiculo", "Compra", "Compra Ford Ranger XLT (AC517BV) — MP Agustín", 2000000, "box_mp_agustin", "veh_ranger", null, "grp_crng", "alfredo");
  mv("mv_rng_g1", daysAgo(30), "egreso", "gasto_vehiculo", "Mecánica", "Kit distribución y embrague completo", 580000, "box_efectivo", "veh_ranger", null, null, "alfredo");
  mv("mv_rng_g2", daysAgo(27), "egreso", "gasto_vehiculo", "Repuestos / Accesorios", "Batería nueva 90Ah y escobillas", 340000, "box_mp_alfredo", "veh_ranger", null, null, "agustin");

  // Hilux
  mv("mv_hlx_c1", daysAgo(26), "egreso", "compra_vehiculo", "Compra", "Compra Toyota Hilux SRX (AF412KR) — Efectivo", 25500000, "box_efectivo", "veh_hilux", null, "grp_chlx", "alfredo");
  mv("mv_hlx_c2", daysAgo(26), "egreso", "compra_vehiculo", "Compra", "Compra Toyota Hilux SRX (AF412KR) — Aporte Alfredo", 3000000, "box_aporte_alfredo", "veh_hilux", null, "grp_chlx", "alfredo");
  mv("mv_hlx_g1", daysAgo(22), "egreso", "gasto_vehiculo", "Gestoría / Transferencia", "Carpeta 08 certificado e informes", 410000, "box_mp_agustin", "veh_hilux", null, null, "agustin");
  mv("mv_hlx_g2", daysAgo(18), "egreso", "gasto_vehiculo", "Estética / Lavado / Pulido", "Detailing completo y tratamiento cerámico", 280000, "box_efectivo", "veh_hilux", null, null, "alfredo");

  // Golf
  mv("mv_glf_c", daysAgo(19), "egreso", "compra_vehiculo", "Compra", "Compra Volkswagen Golf Highline (AD891MP)", 14800000, "box_efectivo", "veh_golf", null, null, "agustin");
  mv("mv_glf_g1", daysAgo(15), "egreso", "gasto_vehiculo", "Chapa y Pintura", "Pulido ópticas y retoque guardabarros", 260000, "box_mp_alfredo", "veh_golf", null, null, "alfredo");
  mv("mv_glf_g2", daysAgo(11), "egreso", "gasto_vehiculo", "Mecánica", "Pastillas de freno delanteras y revisión DSG", 180000, "box_efectivo", "veh_golf", null, null, "agustin");

  // Cronos
  mv("mv_crn_c1", daysAgo(12), "egreso", "compra_vehiculo", "Compra", "Compra Fiat Cronos Precision (AG204LX) — Efectivo", 10600000, "box_efectivo", "veh_cronos", null, "grp_ccrn", "agustin");
  mv("mv_crn_c2", daysAgo(12), "egreso", "compra_vehiculo", "Compra", "Compra Fiat Cronos Precision (AG204LX) — Aporte Agustín", 2000000, "box_aporte_agustin", "veh_cronos", null, "grp_ccrn", "agustin");
  mv("mv_crn_g1", daysAgo(9), "egreso", "gasto_vehiculo", "Gestoría / Transferencia", "Pedido de informe histórico y multas", 145000, "box_mp_agustin", "veh_cronos", null, null, "agustin");
  mv("mv_crn_g2", daysAgo(7), "egreso", "gasto_vehiculo", "Estética / Lavado / Pulido", "Lavado de motor y carrocería", 90000, "box_efectivo", "veh_cronos", null, null, "alfredo");

  // Generales
  mv("mv_gen_1", daysAgo(25), "egreso", "gasto_general", "Alquiler local", "Alquiler salón y cochera — Mes actual", 650000, "box_efectivo", null, null, null, "alfredo");
  mv("mv_gen_2", daysAgo(16), "egreso", "gasto_general", "Publicidad / Portales", "Publicación destacada en portales", 280000, "box_mp_agustin", null, null, null, "agustin");
  mv("mv_gen_3", daysAgo(10), "egreso", "gasto_general", "Servicios (Luz / Gas / Internet)", "Luz, fibra óptica y alarma", 145000, "box_mp_alfredo", null, null, null, "alfredo");
  mv("mv_gen_4", daysAgo(3), "ingreso", "ingreso_general", "Intereses / Rendimientos MP", "Rendimientos diarios cuenta MP Agustín", 195000, "box_mp_agustin", null, null, null, "agustin");

  const insAudit = db.prepare("INSERT INTO audit_log (entity_type, entity_id, action, summary, user_id, user_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)");
  insAudit.run("vehicle", "veh_cruze", "sell", "Registró venta Chevrolet Cruze (AE305JP) por $ 20.100.000", "alfredo", "Alfredo Rau", ts);
  insAudit.run("movement", "mv_crn_g2", "create", "Cargó gasto Estética ($ 90.000) en Fiat Cronos", "alfredo", "Alfredo Rau", ts);
  insAudit.run("movement", "mv_gen_4", "create", "Registró ingreso Rendimientos MP ($ 195.000) en MP Agustín", "agustin", "Agustín Moggia", ts);

  setMeta("is_demo", "1");
}

ensureUsersSeeded();
if (!getMeta("initialized")) {
  seedDemoData();
  setMeta("initialized", "1");
  setMeta("revision", "1");
}

// =============================================================================
// STATE BUILDER & AUDIT LOGGING
// =============================================================================
function logAudit(entityType, entityId, action, summary, user) {
  db.prepare(
    "INSERT INTO audit_log (entity_type, entity_id, action, summary, user_id, user_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).run(entityType, entityId || null, action, summary, user.id, user.name, nowISO());
}

function getOnlineUsersList() {
  const map = new Map();
  for (const c of sseClients) {
    if (!c.userId) continue;
    const u = DEFAULT_USERS.find((x) => x.id === c.userId);
    const existing = map.get(c.userId) || { id: c.userId, name: u?.name || c.userId, initials: u?.initials || "?", color: u?.color || "#64748b", connections: 0 };
    existing.connections++;
    map.set(c.userId, existing);
  }
  return Array.from(map.values());
}

function buildFullState() {
  const users = db.prepare("SELECT id, name, initials, color, (pin_hash IS NOT NULL) AS has_pin FROM users ORDER BY id").all().map((u) => ({
    id: u.id,
    name: u.name,
    initials: u.initials,
    color: u.color,
    hasPin: Boolean(u.has_pin)
  }));

  const boxes = db.prepare("SELECT * FROM boxes ORDER BY created_at ASC, rowid ASC").all().map((b) => ({
    id: b.id,
    name: b.name,
    type: b.type,
    color: b.color,
    createdBy: b.created_by,
    createdAt: b.created_at,
    updatedBy: b.updated_by,
    updatedAt: b.updated_at
  }));

  const catRows = db.prepare("SELECT id, group_key, name FROM categories ORDER BY rowid ASC").all();
  const categories = { vehicleExpense: [], generalExpense: [], generalIncome: [] };
  for (const c of catRows) {
    if (categories[c.group_key]) categories[c.group_key].push(c.name);
  }

  const photoRows = db.prepare("SELECT * FROM vehicle_photos ORDER BY sort_order ASC, created_at ASC").all();
  const photosByVehicle = new Map();
  for (const p of photoRows) {
    if (!photosByVehicle.has(p.vehicle_id)) photosByVehicle.set(p.vehicle_id, []);
    photosByVehicle.get(p.vehicle_id).push({
      id: p.id,
      url: `/uploads/${encodeURIComponent(p.filename)}`,
      filename: p.filename,
      name: p.original_name || p.filename,
      sortOrder: p.sort_order,
      createdBy: p.created_by,
      createdAt: p.created_at
    });
  }

  const vehicles = db.prepare("SELECT * FROM vehicles ORDER BY created_at DESC, rowid DESC").all().map((v) => {
    let docs = {};
    try { docs = JSON.parse(v.docs_json || "{}"); } catch (_) {}
    return {
      id: v.id,
      status: v.status,
      brand: v.brand,
      model: v.model,
      version: v.version || "",
      year: v.year,
      km: v.km || 0,
      plate: v.plate || "",
      type: v.type || "Auto",
      color: v.color || "",
      fuel: v.fuel || "Nafta",
      transmission: v.transmission || "Manual",
      doors: v.doors || "5",
      engineNumber: v.engine_number || "",
      chassisNumber: v.chassis_number || "",
      purchaseDate: v.purchase_date || "",
      purchasePrice: Number(v.purchase_price) || 0,
      sellerName: v.seller_name || "",
      sellerPhone: v.seller_phone || "",
      suggestedPrice: Number(v.suggested_price) || 0,
      usdRef: Number(v.usd_ref) || 0,
      docs,
      notes: v.notes || "",
      saleDate: v.sale_date || null,
      salePrice: v.sale_price !== null && v.sale_price !== undefined ? Number(v.sale_price) : null,
      buyerName: v.buyer_name || "",
      buyerDni: v.buyer_dni || "",
      buyerPhone: v.buyer_phone || "",
      saleNotes: v.sale_notes || "",
      photos: photosByVehicle.get(v.id) || [],
      createdBy: v.created_by,
      createdAt: v.created_at,
      updatedBy: v.updated_by,
      updatedAt: v.updated_at
    };
  });

  const movements = db.prepare("SELECT * FROM movements ORDER BY date DESC, created_at DESC, rowid DESC").all().map((m) => ({
    id: m.id,
    date: m.date,
    kind: m.kind,
    category: m.category,
    subcategory: m.subcategory || "",
    description: m.description,
    amount: Number(m.amount) || 0,
    boxId: m.box_id,
    vehicleId: m.vehicle_id || null,
    installmentId: m.installment_id || null,
    partnerId: m.partner_id || null,
    transferPairId: m.transfer_pair_id || null,
    groupId: m.group_id || null,
    createdBy: m.created_by,
    createdAt: m.created_at,
    updatedBy: m.updated_by,
    updatedAt: m.updated_at
  }));

  const installments = db.prepare("SELECT * FROM installments ORDER BY due_date ASC, installment_number ASC, rowid ASC").all().map((i) => ({
    id: i.id,
    vehicleId: i.vehicle_id,
    direction: i.direction,
    installmentNumber: i.installment_number,
    totalInstallments: i.total_installments,
    dueDate: i.due_date,
    amount: Number(i.amount) || 0,
    paidAmount: Number(i.paid_amount) || 0,
    status: i.status,
    paidDate: i.paid_date || null,
    boxId: i.box_id || null,
    notes: i.notes || "",
    createdBy: i.created_by,
    createdAt: i.created_at,
    updatedBy: i.updated_by,
    updatedAt: i.updated_at
  }));

  const auditLog = db.prepare("SELECT * FROM audit_log ORDER BY id DESC LIMIT 60").all().map((a) => ({
    id: a.id,
    entityType: a.entity_type,
    entityId: a.entity_id,
    action: a.action,
    summary: a.summary,
    userId: a.user_id,
    userName: a.user_name,
    createdAt: a.created_at
  }));

  return {
    revision: getRevision(),
    isDemo: getMeta("is_demo", "0") === "1",
    users,
    boxes,
    categories,
    vehicles,
    movements,
    installments,
    auditLog,
    onlineUsers: getOnlineUsersList()
  };
}

function addDaysToISO(iso, days) {
  const [y, m, d] = String(iso || todayISO()).split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}

function addMonthsToISO(iso, months) {
  const [y, m, d] = String(iso || todayISO()).split("-").map(Number);
  const target = new Date(y, (m || 1) - 1 + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  const day = Math.min(d || 1, lastDay);
  return `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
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
    rows.push({
      installmentNumber: i + 1,
      totalInstallments: count,
      dueDate,
      amount: perInstallment
    });
  }
  return rows;
}

// =============================================================================
// REAL-TIME SSE BROADCASTING
// =============================================================================
const sseClients = new Set();

function sendSSE(res, event, data) {
  try {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  } catch (_) {}
}

function broadcastPresence() {
  const onlineUsers = getOnlineUsersList();
  for (const client of sseClients) {
    sendSSE(client.res, "presence", { onlineUsers });
  }
}

function broadcastSync({ action, summary, user, clientId }) {
  const fullState = buildFullState();
  const payload = {
    type: "sync",
    revision: fullState.revision,
    action,
    summary,
    userId: user.id,
    userName: user.name,
    clientId: clientId || null,
    state: fullState
  };
  for (const client of sseClients) {
    sendSSE(client.res, "sync", payload);
  }
  return fullState;
}

setInterval(() => {
  for (const client of sseClients) {
    try {
      client.res.write(`: heartbeat ${Date.now()}\n\n`);
    } catch (_) {}
  }
}, 20000);

// =============================================================================
// HTTP HELPERS & AUTH
// =============================================================================
function sendJSON(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(body);
}

function parseBody(req, maxBytes = 25 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error("Cuerpo de solicitud demasiado grande."));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (_) {
        reject(new Error("JSON inválido."));
      }
    });
    req.on("error", reject);
  });
}

function requireUser(req, body = {}) {
  const userId = String(req.headers["x-user-id"] || body.userId || "").trim();
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
  if (!user) {
    const err = new Error("Seleccioná un usuario válido (Alfredo Rau o Agustín Moggia).");
    err.status = 401;
    throw err;
  }
  if (user.pin_hash) {
    const pin = String(req.headers["x-user-pin"] || body.pin || "");
    if (hashPin(pin) !== user.pin_hash) {
      const err = new Error("PIN incorrecto para " + user.name);
      err.status = 403;
      throw err;
    }
  }
  return user;
}

function runTx(fn) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (err) {
    try { db.exec("ROLLBACK"); } catch (_) {}
    throw err;
  }
}

// =============================================================================
// HTTP ROUTER
// =============================================================================
const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  const pathname = reqUrl.pathname;
  const method = req.method.toUpperCase();

  try {
    // -------------------------------------------------------------------------
    // SSE REAL-TIME STREAM
    // -------------------------------------------------------------------------
    if (method === "GET" && pathname === "/api/events") {
      const userId = reqUrl.searchParams.get("userId") || "";
      const clientId = reqUrl.searchParams.get("clientId") || uid("cli");

      res.writeHead(200, {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "Connection": "keep-alive",
        "X-Accel-Buffering": "no"
      });

      const clientObj = { res, userId, clientId };
      sseClients.add(clientObj);

      sendSSE(res, "connected", {
        revision: getRevision(),
        clientId,
        onlineUsers: getOnlineUsersList()
      });
      broadcastPresence();

      req.on("close", () => {
        sseClients.delete(clientObj);
        broadcastPresence();
      });
      return;
    }

    // -------------------------------------------------------------------------
    // STATIC UPLOADS (VEHICLE PHOTOS)
    // -------------------------------------------------------------------------
    if (method === "GET" && pathname.startsWith("/uploads/")) {
      const file = path.basename(decodeURIComponent(pathname.slice("/uploads/".length)));
      const fullPath = path.join(UPLOADS_DIR, file);
      if (!fullPath.startsWith(UPLOADS_DIR) || !fs.existsSync(fullPath)) {
        res.writeHead(404);
        return res.end("Not found");
      }
      const ext = path.extname(file).toLowerCase();
      const mime = ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
      res.writeHead(200, {
        "Content-Type": mime,
        "Cache-Control": "public, max-age=31536000, immutable"
      });
      fs.createReadStream(fullPath).pipe(res);
      return;
    }

    // -------------------------------------------------------------------------
    // API ENDPOINTS
    // -------------------------------------------------------------------------
    if (method === "GET" && pathname === "/api/health") {
      return sendJSON(res, 200, { ok: true, revision: getRevision(), clients: sseClients.size });
    }

    if (method === "GET" && pathname === "/api/state") {
      const since = parseInt(reqUrl.searchParams.get("since") || "0", 10);
      const rev = getRevision();
      if (since && since === rev) {
        return sendJSON(res, 200, { upToDate: true, revision: rev, onlineUsers: getOnlineUsersList() });
      }
      return sendJSON(res, 200, buildFullState());
    }

    if (method === "POST" && pathname === "/api/auth/verify") {
      const body = await parseBody(req);
      const user = db.prepare("SELECT * FROM users WHERE id = ?").get(String(body.userId || ""));
      if (!user) return sendJSON(res, 404, { error: "Usuario no encontrado." });
      if (user.pin_hash && hashPin(String(body.pin || "")) !== user.pin_hash) {
        return sendJSON(res, 403, { error: "PIN incorrecto." });
      }
      return sendJSON(res, 200, {
        ok: true,
        user: { id: user.id, name: user.name, initials: user.initials, color: user.color, hasPin: Boolean(user.pin_hash) }
      });
    }

    if (method === "POST" && pathname === "/api/users/pin") {
      const body = await parseBody(req);
      const user = requireUser(req, body);
      const newPin = String(body.newPin || "").trim();
      if (newPin && !/^\d{4,6}$/.test(newPin)) {
        return sendJSON(res, 400, { error: "El PIN debe tener entre 4 y 6 dígitos numéricos." });
      }
      db.prepare("UPDATE users SET pin_hash = ? WHERE id = ?").run(newPin ? hashPin(newPin) : null, user.id);
      const state = broadcastSync({ action: "pin_update", summary: `${user.name} actualizó su PIN`, user, clientId: body.clientId });
      return sendJSON(res, 200, { ok: true, state });
    }

    // -------------------------------------------------------------------------
    // VEHICLES CRUD + PHOTOS + SALE
    // -------------------------------------------------------------------------
    if (method === "POST" && pathname === "/api/vehicles") {
      const body = await parseBody(req);
      const user = requireUser(req, body);
      const brand = String(body.brand || "").trim();
      const model = String(body.model || "").trim();
      if (!brand || !model) return sendJSON(res, 400, { error: "Completá Marca y Modelo." });

      const plate = String(body.plate || "").trim().toUpperCase().replace(/\s+/g, "");
      const purchasePrice = round2(body.purchasePrice);
      const purchaseDate = String(body.purchaseDate || todayISO());
      const splitRows = Array.isArray(body.splitRows) ? body.splitRows.filter((r) => r.boxId && round2(r.amount) > 0) : [];
      const paidUpfront = round2(splitRows.reduce((s, r) => s + round2(r.amount), 0));
      const instPlan = body.installmentsPlan && Number(body.installmentsPlan.count) > 0 ? body.installmentsPlan : null;

      if (body.registerCash && purchasePrice > 0) {
        if (paidUpfront > purchasePrice + 0.01) {
          return sendJSON(res, 400, { error: "El pago inicial en cajas no puede superar el precio de compra." });
        }
        if (!instPlan && Math.abs(paidUpfront - purchasePrice) > 0.01) {
          return sendJSON(res, 400, { error: "La suma asignada a cajas debe coincidir con el precio de compra o activar cuotas por el saldo." });
        }
      }

      const schedule = instPlan
        ? buildInstallmentSchedule({ ...instPlan, totalFinanced: Math.max(0, round2(purchasePrice - (body.registerCash ? paidUpfront : 0))) })
        : [];
      if (instPlan && schedule.length === 0) {
        return sendJSON(res, 400, { error: "Verificá la cantidad y monto de las cuotas a pagar." });
      }

      const savedPhotos = [];
      if (Array.isArray(body.photos)) {
        for (const p of body.photos) {
          const sp = saveBase64PhotoToDisk(p);
          if (sp) savedPhotos.push(sp);
        }
      }

      const newId = uid("veh");
      const ts = nowISO();
      const summary = `Ingresó ${brand} ${model}${plate ? ` (${plate})` : ""} a stock${schedule.length ? ` (${schedule.length} cuotas)` : ""}`;

      try {
        runTx(() => {
          db.prepare(`
            INSERT INTO vehicles (
              id, status, brand, model, version, year, km, plate, type, color, fuel, transmission, doors,
              engine_number, chassis_number, purchase_date, purchase_price, seller_name, seller_phone,
              suggested_price, usd_ref, docs_json, notes, created_by, created_at, updated_by, updated_at
            ) VALUES (?, 'disponible', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(
            newId, brand, model, String(body.version || "").trim(),
            parseInt(body.year, 10) || new Date().getFullYear(),
            parseInt(body.km, 10) || 0,
            plate,
            String(body.type || "Auto"),
            String(body.color || "").trim(),
            String(body.fuel || "Nafta"),
            String(body.transmission || "Manual"),
            String(body.doors || "5"),
            String(body.engineNumber || "").trim().toUpperCase(),
            String(body.chassisNumber || "").trim().toUpperCase(),
            purchaseDate, purchasePrice,
            String(body.sellerName || "").trim(),
            String(body.sellerPhone || "").trim(),
            round2(body.suggestedPrice),
            round2(body.usdRef),
            JSON.stringify(body.docs || {}),
            String(body.notes || "").trim(),
            user.id, ts, user.id, ts
          );

          const insPh = db.prepare("INSERT INTO vehicle_photos (id, vehicle_id, filename, original_name, sort_order, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)");
          savedPhotos.forEach((sp, idx) => {
            insPh.run(sp.id, newId, sp.filename, sp.originalName, idx, user.id, ts);
          });

          if (body.registerCash && splitRows.length > 0) {
            const grp = splitRows.length > 1 ? uid("grp") : null;
            const insMov = db.prepare("INSERT INTO movements (id, date, kind, category, subcategory, description, amount, box_id, vehicle_id, installment_id, transfer_pair_id, group_id, created_by, created_at, updated_by, updated_at) VALUES (?, ?, 'egreso', 'compra_vehiculo', 'Compra', ?, ?, ?, ?, NULL, NULL, ?, ?, ?, ?, ?)");
            for (const r of splitRows) {
              const bx = db.prepare("SELECT name FROM boxes WHERE id = ?").get(r.boxId);
              const desc = `Compra ${brand} ${model}${plate ? ` (${plate})` : ""}${schedule.length ? " (Entrega)" : ""}${splitRows.length > 1 ? ` — ${bx?.name || ""}` : ""}`;
              insMov.run(uid("mv"), purchaseDate, desc, round2(r.amount), r.boxId, newId, grp, user.id, ts, user.id, ts);
            }
          }

          if (schedule.length > 0) {
            const insInst = db.prepare("INSERT INTO installments (id, vehicle_id, direction, installment_number, total_installments, due_date, amount, paid_amount, status, paid_date, box_id, notes, created_by, created_at, updated_by, updated_at) VALUES (?, ?, 'pagar', ?, ?, ?, ?, 0, 'pendiente', NULL, NULL, ?, ?, ?, ?, ?)");
            for (const row of schedule) {
              insInst.run(uid("inst"), newId, row.installmentNumber, row.totalInstallments, row.dueDate, row.amount, String(instPlan.notes || "").trim(), user.id, ts, user.id, ts);
            }
          }

          logAudit("vehicle", newId, "create", summary, user);
          bumpRevision();
        });
      } catch (err) {
        savedPhotos.forEach((sp) => deletePhotoFile(sp.filename));
        throw err;
      }

      const state = broadcastSync({ action: "vehicle_create", summary, user, clientId: body.clientId });
      return sendJSON(res, 201, { ok: true, id: newId, state });
    }

    const vehMatch = pathname.match(/^\/api\/vehicles\/([^/]+)$/);
    if (vehMatch && method === "PUT") {
      const vehId = decodeURIComponent(vehMatch[1]);
      const body = await parseBody(req);
      const user = requireUser(req, body);
      const existing = db.prepare("SELECT * FROM vehicles WHERE id = ?").get(vehId);
      if (!existing) return sendJSON(res, 404, { error: "Vehículo no encontrado." });

      const brand = String(body.brand || "").trim();
      const model = String(body.model || "").trim();
      if (!brand || !model) return sendJSON(res, 400, { error: "Completá Marca y Modelo." });
      const plate = String(body.plate || "").trim().toUpperCase().replace(/\s+/g, "");
      const ts = nowISO();
      const summary = `Editó ficha de ${brand} ${model}${plate ? ` (${plate})` : ""}`;

      runTx(() => {
        db.prepare(`
          UPDATE vehicles SET
            brand = ?, model = ?, version = ?, year = ?, km = ?, plate = ?, type = ?, color = ?,
            fuel = ?, transmission = ?, doors = ?, engine_number = ?, chassis_number = ?,
            purchase_date = ?, purchase_price = ?, seller_name = ?, seller_phone = ?,
            suggested_price = ?, usd_ref = ?, docs_json = ?, notes = ?, updated_by = ?, updated_at = ?
          WHERE id = ?
        `).run(
          brand, model, String(body.version || "").trim(),
          parseInt(body.year, 10) || existing.year,
          parseInt(body.km, 10) || 0,
          plate,
          String(body.type || "Auto"),
          String(body.color || "").trim(),
          String(body.fuel || "Nafta"),
          String(body.transmission || "Manual"),
          String(body.doors || "5"),
          String(body.engineNumber || "").trim().toUpperCase(),
          String(body.chassisNumber || "").trim().toUpperCase(),
          String(body.purchaseDate || existing.purchase_date),
          round2(body.purchasePrice),
          String(body.sellerName || "").trim(),
          String(body.sellerPhone || "").trim(),
          round2(body.suggestedPrice),
          round2(body.usdRef),
          JSON.stringify(body.docs || {}),
          String(body.notes || "").trim(),
          user.id, ts, vehId
        );
        logAudit("vehicle", vehId, "update", summary, user);
        bumpRevision();
      });

      const state = broadcastSync({ action: "vehicle_update", summary, user, clientId: body.clientId });
      return sendJSON(res, 200, { ok: true, state });
    }

    if (vehMatch && method === "DELETE") {
      const vehId = decodeURIComponent(vehMatch[1]);
      const body = await parseBody(req).catch(() => ({}));
      const user = requireUser(req, body);
      const existing = db.prepare("SELECT * FROM vehicles WHERE id = ?").get(vehId);
      if (!existing) return sendJSON(res, 404, { error: "Vehículo no encontrado." });

      const photos = db.prepare("SELECT filename FROM vehicle_photos WHERE vehicle_id = ?").all(vehId);
      const summary = `Eliminó ${existing.brand} ${existing.model}${existing.plate ? ` (${existing.plate})` : ""}`;

      runTx(() => {
        db.prepare("DELETE FROM movements WHERE vehicle_id = ?").run(vehId);
        db.prepare("DELETE FROM vehicles WHERE id = ?").run(vehId);
        logAudit("vehicle", vehId, "delete", summary, user);
        bumpRevision();
      });

      photos.forEach((p) => deletePhotoFile(p.filename));
      const state = broadcastSync({ action: "vehicle_delete", summary, user, clientId: body.clientId });
      return sendJSON(res, 200, { ok: true, state });
    }

    const docsMatch = pathname.match(/^\/api\/vehicles\/([^/]+)\/docs$/);
    if (docsMatch && method === "POST") {
      const vehId = decodeURIComponent(docsMatch[1]);
      const body = await parseBody(req);
      const user = requireUser(req, body);
      const existing = db.prepare("SELECT * FROM vehicles WHERE id = ?").get(vehId);
      if (!existing) return sendJSON(res, 404, { error: "Vehículo no encontrado." });

      let docs = {};
      try { docs = JSON.parse(existing.docs_json || "{}"); } catch (_) {}
      const key = String(body.key || "");
      docs[key] = !docs[key];
      const summary = `Actualizó documentación de ${existing.brand} ${existing.model}`;

      runTx(() => {
        db.prepare("UPDATE vehicles SET docs_json = ?, updated_by = ?, updated_at = ? WHERE id = ?").run(JSON.stringify(docs), user.id, nowISO(), vehId);
        logAudit("vehicle", vehId, "update", summary, user);
        bumpRevision();
      });

      const state = broadcastSync({ action: "vehicle_docs", summary, user, clientId: body.clientId });
      return sendJSON(res, 200, { ok: true, state });
    }

    const photosMatch = pathname.match(/^\/api\/vehicles\/([^/]+)\/photos$/);
    if (photosMatch && method === "POST") {
      const vehId = decodeURIComponent(photosMatch[1]);
      const body = await parseBody(req);
      const user = requireUser(req, body);
      const existing = db.prepare("SELECT * FROM vehicles WHERE id = ?").get(vehId);
      if (!existing) return sendJSON(res, 404, { error: "Vehículo no encontrado." });

      const items = Array.isArray(body.photos) ? body.photos : [];
      if (!items.length) return sendJSON(res, 400, { error: "No se recibieron imágenes." });

      const saved = [];
      for (const item of items) {
        const sp = saveBase64PhotoToDisk(item);
        if (sp) saved.push(sp);
      }
      if (!saved.length) return sendJSON(res, 400, { error: "Formato de imagen inválido." });

      const maxOrderRow = db.prepare("SELECT COALESCE(MAX(sort_order), -1) AS m FROM vehicle_photos WHERE vehicle_id = ?").get(vehId);
      let nextOrder = (maxOrderRow?.m ?? -1) + 1;
      const ts = nowISO();
      const summary = `Agregó ${saved.length} foto(s) a ${existing.brand} ${existing.model}`;

      try {
        runTx(() => {
          const insPh = db.prepare("INSERT INTO vehicle_photos (id, vehicle_id, filename, original_name, sort_order, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)");
          for (const sp of saved) {
            insPh.run(sp.id, vehId, sp.filename, sp.originalName, nextOrder++, user.id, ts);
          }
          db.prepare("UPDATE vehicles SET updated_by = ?, updated_at = ? WHERE id = ?").run(user.id, ts, vehId);
          logAudit("photo", vehId, "create", summary, user);
          bumpRevision();
        });
      } catch (err) {
        saved.forEach((sp) => deletePhotoFile(sp.filename));
        throw err;
      }

      const state = broadcastSync({ action: "photo_add", summary, user, clientId: body.clientId });
      return sendJSON(res, 201, { ok: true, state });
    }

    const coverMatch = pathname.match(/^\/api\/vehicles\/([^/]+)\/photos\/([^/]+)\/cover$/);
    if (coverMatch && method === "POST") {
      const vehId = decodeURIComponent(coverMatch[1]);
      const photoId = decodeURIComponent(coverMatch[2]);
      const body = await parseBody(req).catch(() => ({}));
      const user = requireUser(req, body);
      const existing = db.prepare("SELECT * FROM vehicles WHERE id = ?").get(vehId);
      if (!existing) return sendJSON(res, 404, { error: "Vehículo no encontrado." });

      const list = db.prepare("SELECT id FROM vehicle_photos WHERE vehicle_id = ? ORDER BY sort_order ASC, created_at ASC").all(vehId);
      if (!list.some((p) => p.id === photoId)) return sendJSON(res, 404, { error: "Foto no encontrada." });

      const ordered = [photoId, ...list.map((p) => p.id).filter((id) => id !== photoId)];
      const summary = `Cambió foto de portada de ${existing.brand} ${existing.model}`;

      runTx(() => {
        const upd = db.prepare("UPDATE vehicle_photos SET sort_order = ? WHERE id = ?");
        ordered.forEach((id, i) => upd.run(i, id));
        db.prepare("UPDATE vehicles SET updated_by = ?, updated_at = ? WHERE id = ?").run(user.id, nowISO(), vehId);
        logAudit("photo", vehId, "update", summary, user);
        bumpRevision();
      });

      const state = broadcastSync({ action: "photo_cover", summary, user, clientId: body.clientId });
      return sendJSON(res, 200, { ok: true, state });
    }

    const photoDelMatch = pathname.match(/^\/api\/vehicles\/([^/]+)\/photos\/([^/]+)$/);
    if (photoDelMatch && method === "DELETE") {
      const vehId = decodeURIComponent(photoDelMatch[1]);
      const photoId = decodeURIComponent(photoDelMatch[2]);
      const body = await parseBody(req).catch(() => ({}));
      const user = requireUser(req, body);
      const existing = db.prepare("SELECT * FROM vehicles WHERE id = ?").get(vehId);
      const ph = db.prepare("SELECT * FROM vehicle_photos WHERE id = ? AND vehicle_id = ?").get(photoId, vehId);
      if (!existing || !ph) return sendJSON(res, 404, { error: "Foto no encontrada." });

      const summary = `Eliminó una foto de ${existing.brand} ${existing.model}`;
      runTx(() => {
        db.prepare("DELETE FROM vehicle_photos WHERE id = ?").run(photoId);
        db.prepare("UPDATE vehicles SET updated_by = ?, updated_at = ? WHERE id = ?").run(user.id, nowISO(), vehId);
        logAudit("photo", vehId, "delete", summary, user);
        bumpRevision();
      });
      deletePhotoFile(ph.filename);

      const state = broadcastSync({ action: "photo_delete", summary, user, clientId: body.clientId });
      return sendJSON(res, 200, { ok: true, state });
    }

    const sellMatch = pathname.match(/^\/api\/vehicles\/([^/]+)\/sell$/);
    if (sellMatch && method === "POST") {
      const vehId = decodeURIComponent(sellMatch[1]);
      const body = await parseBody(req);
      const user = requireUser(req, body);
      const existing = db.prepare("SELECT * FROM vehicles WHERE id = ?").get(vehId);
      if (!existing) return sendJSON(res, 404, { error: "Vehículo no encontrado." });
      if (existing.status === "vendido") return sendJSON(res, 400, { error: "Este vehículo ya figura como vendido." });

      const salePrice = round2(body.salePrice);
      const saleDate = String(body.saleDate || todayISO());
      const splitRows = Array.isArray(body.splitRows) ? body.splitRows.filter((r) => r.boxId && round2(r.amount) > 0) : [];
      const paidUpfront = round2(splitRows.reduce((s, r) => s + round2(r.amount), 0));
      const instPlan = body.installmentsPlan && Number(body.installmentsPlan.count) > 0 ? body.installmentsPlan : null;

      if (salePrice <= 0) {
        return sendJSON(res, 400, { error: "Ingresá un precio de venta válido." });
      }
      if (paidUpfront > salePrice + 0.01) {
        return sendJSON(res, 400, { error: "El cobro inicial no puede superar el precio de venta." });
      }
      if (!instPlan && (!splitRows.length || Math.abs(paidUpfront - salePrice) > 0.01)) {
        return sendJSON(res, 400, { error: "La suma cobrada en cajas debe coincidir con el precio de venta o activar cuotas por el saldo." });
      }

      const schedule = instPlan
        ? buildInstallmentSchedule({ ...instPlan, totalFinanced: Math.max(0, round2(salePrice - paidUpfront)) })
        : [];
      if (instPlan && schedule.length === 0) {
        return sendJSON(res, 400, { error: "Verificá la cantidad y monto de las cuotas a cobrar." });
      }

      const ts = nowISO();
      const summary = `Vendió ${existing.brand} ${existing.model}${existing.plate ? ` (${existing.plate})` : ""} por ${moneyFmt(salePrice)}${schedule.length ? ` (${schedule.length} cuotas)` : ""}`;

      runTx(() => {
        if (body.extraExpense && round2(body.extraExpense.amount) > 0 && body.extraExpense.boxId) {
          db.prepare(
            "INSERT INTO movements (id, date, kind, category, subcategory, description, amount, box_id, vehicle_id, installment_id, transfer_pair_id, group_id, created_by, created_at, updated_by, updated_at) VALUES (?, ?, 'egreso', 'gasto_vehiculo', 'Comisión', ?, ?, ?, ?, NULL, NULL, NULL, ?, ?, ?, ?)"
          ).run(
            uid("mv"), saleDate,
            String(body.extraExpense.description || "Gasto de venta").trim(),
            round2(body.extraExpense.amount),
            String(body.extraExpense.boxId),
            vehId, user.id, ts, user.id, ts
          );
        }

        if (splitRows.length > 0) {
          const grp = splitRows.length > 1 ? uid("grp") : null;
          const insMov = db.prepare(
            "INSERT INTO movements (id, date, kind, category, subcategory, description, amount, box_id, vehicle_id, installment_id, transfer_pair_id, group_id, created_by, created_at, updated_by, updated_at) VALUES (?, ?, 'ingreso', 'venta_vehiculo', 'Venta', ?, ?, ?, ?, NULL, NULL, ?, ?, ?, ?, ?)"
          );
          for (const r of splitRows) {
            const bx = db.prepare("SELECT name FROM boxes WHERE id = ?").get(r.boxId);
            const desc = `Venta ${existing.brand} ${existing.model}${existing.plate ? ` (${existing.plate})` : ""}${schedule.length ? " (Entrega)" : ""}${splitRows.length > 1 ? ` — ${bx?.name || ""}` : ""}`;
            insMov.run(uid("mv"), saleDate, desc, round2(r.amount), r.boxId, vehId, grp, user.id, ts, user.id, ts);
          }
        }

        if (schedule.length > 0) {
          const insInst = db.prepare("INSERT INTO installments (id, vehicle_id, direction, installment_number, total_installments, due_date, amount, paid_amount, status, paid_date, box_id, notes, created_by, created_at, updated_by, updated_at) VALUES (?, ?, 'cobrar', ?, ?, ?, ?, 0, 'pendiente', NULL, NULL, ?, ?, ?, ?, ?)");
          for (const row of schedule) {
            insInst.run(uid("inst"), vehId, row.installmentNumber, row.totalInstallments, row.dueDate, row.amount, String(instPlan.notes || "").trim(), user.id, ts, user.id, ts);
          }
        }

        db.prepare(`
          UPDATE vehicles SET
            status = 'vendido', sale_date = ?, sale_price = ?, buyer_name = ?, buyer_dni = ?, buyer_phone = ?, sale_notes = ?,
            updated_by = ?, updated_at = ?
          WHERE id = ?
        `).run(
          saleDate, salePrice,
          String(body.buyerName || "").trim(),
          String(body.buyerDni || "").trim(),
          String(body.buyerPhone || "").trim(),
          String(body.saleNotes || "").trim(),
          user.id, ts, vehId
        );

        logAudit("vehicle", vehId, "sell", summary, user);
        bumpRevision();
      });

      const state = broadcastSync({ action: "vehicle_sell", summary, user, clientId: body.clientId });
      return sendJSON(res, 200, { ok: true, state });
    }

    const revertMatch = pathname.match(/^\/api\/vehicles\/([^/]+)\/revert-sale$/);
    if (revertMatch && method === "POST") {
      const vehId = decodeURIComponent(revertMatch[1]);
      const body = await parseBody(req).catch(() => ({}));
      const user = requireUser(req, body);
      const existing = db.prepare("SELECT * FROM vehicles WHERE id = ?").get(vehId);
      if (!existing) return sendJSON(res, 404, { error: "Vehículo no encontrado." });

      const summary = `Revirtió venta de ${existing.brand} ${existing.model} (volvió a Disponible)`;
      runTx(() => {
        db.prepare(`
          UPDATE vehicles SET
            status = 'disponible', sale_date = NULL, sale_price = NULL, buyer_name = NULL, buyer_dni = NULL, buyer_phone = NULL, sale_notes = NULL,
            updated_by = ?, updated_at = ?
          WHERE id = ?
        `).run(user.id, nowISO(), vehId);
        db.prepare("DELETE FROM movements WHERE vehicle_id = ? AND category IN ('venta_vehiculo', 'cobro_cuota_venta')").run(vehId);
        db.prepare("DELETE FROM installments WHERE vehicle_id = ? AND direction = 'cobrar'").run(vehId);
        logAudit("vehicle", vehId, "revert_sale", summary, user);
        bumpRevision();
      });

      const state = broadcastSync({ action: "vehicle_revert_sale", summary, user, clientId: body.clientId });
      return sendJSON(res, 200, { ok: true, state });
    }

    // -------------------------------------------------------------------------
    // MOVEMENTS CRUD (INGRESO / EGRESO / GASTO VEHICULO / TRANSFERENCIA)
    // -------------------------------------------------------------------------
    if (method === "POST" && pathname === "/api/movements") {
      const body = await parseBody(req);
      const user = requireUser(req, body);
      const amount = round2(body.amount);
      const date = String(body.date || todayISO());
      if (amount <= 0) return sendJSON(res, 400, { error: "El monto debe ser mayor a cero." });

      const ts = nowISO();
      let summary = "";

      if (body.mode === "transferencia") {
        const fromBoxId = String(body.fromBoxId || "");
        const toBoxId = String(body.toBoxId || "");
        if (!fromBoxId || !toBoxId || fromBoxId === toBoxId) {
          return sendJSON(res, 400, { error: "Elegí dos cajas distintas para transferir." });
        }
        const fromBox = db.prepare("SELECT name FROM boxes WHERE id = ?").get(fromBoxId);
        const toBox = db.prepare("SELECT name FROM boxes WHERE id = ?").get(toBoxId);
        if (!fromBox || !toBox) return sendJSON(res, 404, { error: "Caja no encontrada." });

        const desc = String(body.description || "").trim() || `Transferencia ${fromBox.name} → ${toBox.name}`;
        const pairId = uid("tr");
        summary = `Transfirió ${moneyFmt(amount)} (${fromBox.name} → ${toBox.name})`;

        runTx(() => {
          const ins = db.prepare("INSERT INTO movements (id, date, kind, category, subcategory, description, amount, box_id, vehicle_id, transfer_pair_id, group_id, created_by, created_at, updated_by, updated_at) VALUES (?, ?, ?, 'transferencia', 'Transferencia', ?, ?, ?, NULL, ?, NULL, ?, ?, ?, ?)");
          ins.run(uid("mv"), date, "egreso", desc, amount, fromBoxId, pairId, user.id, ts, user.id, ts);
          ins.run(uid("mv"), date, "ingreso", desc, amount, toBoxId, pairId, user.id, ts, user.id, ts);
          logAudit("movement", pairId, "create", summary, user);
          bumpRevision();
        });

        const state = broadcastSync({ action: "movement_create", summary, user, clientId: body.clientId });
        return sendJSON(res, 201, { ok: true, state });
      }

      const kind = body.kind === "ingreso" ? "ingreso" : "egreso";
      const boxId = String(body.boxId || "");
      const box = db.prepare("SELECT name FROM boxes WHERE id = ?").get(boxId);
      if (!box) return sendJSON(res, 404, { error: "Caja no encontrada." });

      const vehicleId = kind === "egreso" && body.vehicleId ? String(body.vehicleId) : null;
      const veh = vehicleId ? db.prepare("SELECT brand, model, plate FROM vehicles WHERE id = ?").get(vehicleId) : null;
      if (vehicleId && !veh) return sendJSON(res, 404, { error: "Vehículo no encontrado." });

      const subcategory = String(body.subcategory || "").trim();
      let category = body.category || "gasto_general";
      if (kind === "ingreso") {
        category = subcategory.toLowerCase() === "aporte de socio" ? "aporte" : "ingreso_general";
      } else {
        if (vehicleId) category = "gasto_vehiculo";
        else if (subcategory.toLowerCase() === "retiro de socio") category = "retiro";
        else category = "gasto_general";
      }

      const partnerId = (category === "aporte" || category === "retiro")
        ? (String(body.partnerId || "").trim() || user.id)
        : null;
      const partnerUser = partnerId ? db.prepare("SELECT id, name FROM users WHERE id = ?").get(partnerId) : null;
      const rawDesc = String(body.description || "").trim();
      const description = rawDesc || (partnerUser ? `${subcategory} — ${partnerUser.name}` : (subcategory || (kind === "ingreso" ? "Ingreso" : "Egreso")));
      const mvId = uid("mv");
      summary = vehicleId
        ? `Cargó gasto ${subcategory || "Vehículo"} (${moneyFmt(amount)}) en ${veh.brand} ${veh.model}`
        : `Registró ${kind} ${subcategory ? `(${subcategory}${partnerUser ? ` · ${partnerUser.name}` : ""}) ` : ""}${moneyFmt(amount)} en ${box.name}`;

      runTx(() => {
        db.prepare(
          "INSERT INTO movements (id, date, kind, category, subcategory, description, amount, box_id, vehicle_id, partner_id, transfer_pair_id, group_id, created_by, created_at, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?, ?, ?)"
        ).run(mvId, date, kind, category, subcategory, description, amount, boxId, vehicleId, partnerId, user.id, ts, user.id, ts);
        logAudit("movement", mvId, "create", summary, user);
        bumpRevision();
      });

      const state = broadcastSync({ action: "movement_create", summary, user, clientId: body.clientId });
      return sendJSON(res, 201, { ok: true, id: mvId, state });
    }

    const movMatch = pathname.match(/^\/api\/movements\/([^/]+)$/);
    if (movMatch && method === "PUT") {
      const mvId = decodeURIComponent(movMatch[1]);
      const body = await parseBody(req);
      const user = requireUser(req, body);
      const existing = db.prepare("SELECT * FROM movements WHERE id = ?").get(mvId);
      if (!existing) return sendJSON(res, 404, { error: "Movimiento no encontrado." });

      const amount = round2(body.amount);
      if (amount <= 0) return sendJSON(res, 400, { error: "El monto debe ser mayor a cero." });

      const kind = existing.kind;
      const boxId = String(body.boxId || existing.box_id);
      const vehicleId = kind === "egreso" && body.vehicleId ? String(body.vehicleId) : null;
      const subcategory = String(body.subcategory || "").trim();
      let category = existing.category;
      if (kind === "ingreso") {
        category = subcategory.toLowerCase() === "aporte de socio" ? "aporte" : "ingreso_general";
      } else {
        if (vehicleId) category = "gasto_vehiculo";
        else if (subcategory.toLowerCase() === "retiro de socio") category = "retiro";
        else category = "gasto_general";
      }
      const partnerId = (category === "aporte" || category === "retiro")
        ? (String(body.partnerId || "").trim() || existing.partner_id || user.id)
        : null;
      const partnerUser = partnerId ? db.prepare("SELECT id, name FROM users WHERE id = ?").get(partnerId) : null;
      const rawDesc = String(body.description || "").trim();
      const description = rawDesc || (partnerUser ? `${subcategory} — ${partnerUser.name}` : (subcategory || existing.description));
      const summary = `Editó movimiento "${description}" (${moneyFmt(amount)})`;

      runTx(() => {
        db.prepare(
          "UPDATE movements SET date = ?, category = ?, subcategory = ?, description = ?, amount = ?, box_id = ?, vehicle_id = ?, partner_id = ?, updated_by = ?, updated_at = ? WHERE id = ?"
        ).run(String(body.date || existing.date), category, subcategory, description, amount, boxId, vehicleId, partnerId, user.id, nowISO(), mvId);
        logAudit("movement", mvId, "update", summary, user);
        bumpRevision();
      });

      const state = broadcastSync({ action: "movement_update", summary, user, clientId: body.clientId });
      return sendJSON(res, 200, { ok: true, state });
    }

    if (movMatch && method === "DELETE") {
      const mvId = decodeURIComponent(movMatch[1]);
      const body = await parseBody(req).catch(() => ({}));
      const user = requireUser(req, body);
      const existing = db.prepare("SELECT * FROM movements WHERE id = ?").get(mvId);
      if (!existing) return sendJSON(res, 404, { error: "Movimiento no encontrado." });

      const summary = `Eliminó movimiento "${existing.description}" (${moneyFmt(existing.amount)})`;
      runTx(() => {
        if (existing.transfer_pair_id) {
          db.prepare("DELETE FROM movements WHERE transfer_pair_id = ?").run(existing.transfer_pair_id);
        } else {
          db.prepare("DELETE FROM movements WHERE id = ?").run(mvId);
        }
        if (existing.installment_id) {
          db.prepare("UPDATE installments SET status = 'pendiente', paid_amount = 0, paid_date = NULL, box_id = NULL, updated_by = ?, updated_at = ? WHERE id = ?")
            .run(user.id, nowISO(), existing.installment_id);
        }
        logAudit("movement", mvId, "delete", summary, user);
        bumpRevision();
      });

      const state = broadcastSync({ action: "movement_delete", summary, user, clientId: body.clientId });
      return sendJSON(res, 200, { ok: true, state });
    }

    // -------------------------------------------------------------------------
    // INSTALLMENTS (CUOTAS POR PAGAR / COBRAR)
    // -------------------------------------------------------------------------
    if (method === "POST" && pathname === "/api/installments") {
      const body = await parseBody(req);
      const user = requireUser(req, body);
      const vehicleId = String(body.vehicleId || "");
      const veh = db.prepare("SELECT id, brand, model, plate FROM vehicles WHERE id = ?").get(vehicleId);
      if (!veh) return sendJSON(res, 404, { error: "Vehículo no encontrado." });

      const direction = body.direction === "pagar" ? "pagar" : "cobrar";
      const ts = nowISO();
      const notes = String(body.notes || "").trim();

      let rowsToInsert = [];
      if (body.plan && Number(body.plan.count) > 0) {
        rowsToInsert = buildInstallmentSchedule(body.plan);
      } else {
        const amount = round2(body.amount);
        const dueDate = String(body.dueDate || todayISO());
        if (amount <= 0) return sendJSON(res, 400, { error: "Ingresá un monto válido para la cuota." });
        const existingCount = db.prepare("SELECT COUNT(*) AS c FROM installments WHERE vehicle_id = ? AND direction = ?").get(vehicleId, direction).c;
        const n = Number(body.installmentNumber) || (existingCount + 1);
        const tot = Number(body.totalInstallments) || Math.max(n, existingCount + 1);
        rowsToInsert = [{ installmentNumber: n, totalInstallments: tot, dueDate, amount }];
      }

      if (!rowsToInsert.length) {
        return sendJSON(res, 400, { error: "Verificá la cantidad y el monto de las cuotas." });
      }

      const summary = `Agregó ${rowsToInsert.length} cuota(s) a ${direction === "cobrar" ? "cobrar" : "pagar"} en ${veh.brand} ${veh.model}`;
      runTx(() => {
        const insInst = db.prepare("INSERT INTO installments (id, vehicle_id, direction, installment_number, total_installments, due_date, amount, paid_amount, status, paid_date, box_id, notes, created_by, created_at, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 'pendiente', NULL, NULL, ?, ?, ?, ?, ?)");
        for (const r of rowsToInsert) {
          insInst.run(uid("inst"), vehicleId, direction, r.installmentNumber, r.totalInstallments, r.dueDate, r.amount, notes, user.id, ts, user.id, ts);
        }
        logAudit("installment", vehicleId, "create", summary, user);
        bumpRevision();
      });

      const state = broadcastSync({ action: "installment_create", summary, user, clientId: body.clientId });
      return sendJSON(res, 201, { ok: true, state });
    }

    const instSettleMatch = pathname.match(/^\/api\/installments\/([^/]+)\/settle$/);
    if (instSettleMatch && method === "POST") {
      const instId = decodeURIComponent(instSettleMatch[1]);
      const body = await parseBody(req);
      const user = requireUser(req, body);
      const inst = db.prepare("SELECT * FROM installments WHERE id = ?").get(instId);
      if (!inst) return sendJSON(res, 404, { error: "Cuota no encontrada." });
      if (inst.status !== "pendiente") return sendJSON(res, 400, { error: "Esta cuota ya fue registrada." });

      const boxId = String(body.boxId || "");
      const box = db.prepare("SELECT name FROM boxes WHERE id = ?").get(boxId);
      if (!box) return sendJSON(res, 404, { error: "Elegí una caja válida." });

      const veh = db.prepare("SELECT brand, model, plate FROM vehicles WHERE id = ?").get(inst.vehicle_id);
      const paidAmount = round2(body.amount) > 0 ? round2(body.amount) : round2(inst.amount);
      const paidDate = String(body.date || todayISO());
      const isCobrar = inst.direction === "cobrar";
      const newStatus = isCobrar ? "cobrada" : "pagada";
      const kind = isCobrar ? "ingreso" : "egreso";
      const category = isCobrar ? "cobro_cuota_venta" : "pago_cuota_compra";
      const subcat = isCobrar ? "Cobro cuota venta" : "Pago cuota compra";
      const vehLabel = veh ? `${veh.brand} ${veh.model}${veh.plate ? ` (${veh.plate})` : ""}` : "Vehículo";
      const defaultDesc = `${isCobrar ? "Cobro" : "Pago"} cuota ${inst.installment_number}/${inst.total_installments} — ${vehLabel}`;
      const description = String(body.description || "").trim() || defaultDesc;
      const notes = body.notes !== undefined ? String(body.notes || "").trim() : (inst.notes || "");
      const ts = nowISO();
      const mvId = uid("mv");
      const summary = `${isCobrar ? "Cobró" : "Pagó"} cuota ${inst.installment_number}/${inst.total_installments} de ${vehLabel} (${moneyFmt(paidAmount)}) en ${box.name}`;

      runTx(() => {
        db.prepare(
          "INSERT INTO movements (id, date, kind, category, subcategory, description, amount, box_id, vehicle_id, installment_id, transfer_pair_id, group_id, created_by, created_at, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?, ?, ?)"
        ).run(mvId, paidDate, kind, category, subcat, description, paidAmount, boxId, inst.vehicle_id, inst.id, user.id, ts, user.id, ts);

        db.prepare(
          "UPDATE installments SET status = ?, paid_amount = ?, paid_date = ?, box_id = ?, notes = ?, updated_by = ?, updated_at = ? WHERE id = ?"
        ).run(newStatus, paidAmount, paidDate, boxId, notes, user.id, ts, inst.id);

        logAudit("installment", inst.id, "settle", summary, user);
        bumpRevision();
      });

      const state = broadcastSync({ action: "installment_settle", summary, user, clientId: body.clientId });
      return sendJSON(res, 200, { ok: true, movementId: mvId, state });
    }

    const instMatch = pathname.match(/^\/api\/installments\/([^/]+)$/);
    if (instMatch && method === "DELETE") {
      const instId = decodeURIComponent(instMatch[1]);
      const body = await parseBody(req).catch(() => ({}));
      const user = requireUser(req, body);
      const inst = db.prepare("SELECT * FROM installments WHERE id = ?").get(instId);
      if (!inst) return sendJSON(res, 404, { error: "Cuota no encontrada." });

      const veh = db.prepare("SELECT brand, model FROM vehicles WHERE id = ?").get(inst.vehicle_id);
      const summary = `Eliminó cuota ${inst.installment_number}/${inst.total_installments}${veh ? ` de ${veh.brand} ${veh.model}` : ""}`;
      runTx(() => {
        db.prepare("DELETE FROM movements WHERE installment_id = ?").run(instId);
        db.prepare("DELETE FROM installments WHERE id = ?").run(instId);
        logAudit("installment", instId, "delete", summary, user);
        bumpRevision();
      });

      const state = broadcastSync({ action: "installment_delete", summary, user, clientId: body.clientId });
      return sendJSON(res, 200, { ok: true, state });
    }

    // -------------------------------------------------------------------------
    // BOXES CRUD
    // -------------------------------------------------------------------------
    if (method === "POST" && pathname === "/api/boxes") {
      const body = await parseBody(req);
      const user = requireUser(req, body);
      const name = String(body.name || "").trim();
      const type = String(body.type || "otro");
      const color = String(body.color || "#2563eb");
      if (!name) return sendJSON(res, 400, { error: "Ingresá el nombre de la caja." });

      const boxId = uid("box");
      const ts = nowISO();
      const initBal = round2(body.initialBalance);
      const summary = `Creó la caja "${name}"${initBal > 0 ? ` con saldo inicial ${moneyFmt(initBal)}` : ""}`;

      runTx(() => {
        db.prepare("INSERT INTO boxes (id, name, type, color, created_by, created_at, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
          .run(boxId, name, type, color, user.id, ts, user.id, ts);
        if (initBal > 0) {
          db.prepare("INSERT INTO movements (id, date, kind, category, subcategory, description, amount, box_id, vehicle_id, transfer_pair_id, group_id, created_by, created_at, updated_by, updated_at) VALUES (?, ?, 'ingreso', ?, ?, ?, ?, ?, NULL, NULL, NULL, ?, ?, ?, ?)")
            .run(uid("mv"), todayISO(), type === "aporte" ? "aporte" : "saldo_inicial", type === "aporte" ? "Aporte de socio" : "Saldo inicial", `Saldo inicial — ${name}`, initBal, boxId, user.id, ts, user.id, ts);
        }
        logAudit("box", boxId, "create", summary, user);
        bumpRevision();
      });

      const state = broadcastSync({ action: "box_create", summary, user, clientId: body.clientId });
      return sendJSON(res, 201, { ok: true, id: boxId, state });
    }

    const boxMatch = pathname.match(/^\/api\/boxes\/([^/]+)$/);
    if (boxMatch && method === "PUT") {
      const boxId = decodeURIComponent(boxMatch[1]);
      const body = await parseBody(req);
      const user = requireUser(req, body);
      const existing = db.prepare("SELECT * FROM boxes WHERE id = ?").get(boxId);
      if (!existing) return sendJSON(res, 404, { error: "Caja no encontrada." });

      const name = String(body.name || "").trim();
      if (!name) return sendJSON(res, 400, { error: "El nombre no puede estar vacío." });
      const summary = `Editó la caja "${name}"`;

      runTx(() => {
        db.prepare("UPDATE boxes SET name = ?, type = ?, color = ?, updated_by = ?, updated_at = ? WHERE id = ?")
          .run(name, String(body.type || existing.type), String(body.color || existing.color), user.id, nowISO(), boxId);
        logAudit("box", boxId, "update", summary, user);
        bumpRevision();
      });

      const state = broadcastSync({ action: "box_update", summary, user, clientId: body.clientId });
      return sendJSON(res, 200, { ok: true, state });
    }

    if (boxMatch && method === "DELETE") {
      const boxId = decodeURIComponent(boxMatch[1]);
      const body = await parseBody(req).catch(() => ({}));
      const user = requireUser(req, body);
      const existing = db.prepare("SELECT * FROM boxes WHERE id = ?").get(boxId);
      if (!existing) return sendJSON(res, 404, { error: "Caja no encontrada." });

      const totalBoxes = db.prepare("SELECT COUNT(*) AS c FROM boxes").get().c;
      if (totalBoxes <= 1) return sendJSON(res, 400, { error: "Necesitás mantener al menos una caja." });
      const movCount = db.prepare("SELECT COUNT(*) AS c FROM movements WHERE box_id = ?").get(boxId).c;
      if (movCount > 0) return sendJSON(res, 400, { error: `No se puede eliminar "${existing.name}" porque tiene ${movCount} movimientos.` });

      const summary = `Eliminó la caja "${existing.name}"`;
      runTx(() => {
        db.prepare("DELETE FROM boxes WHERE id = ?").run(boxId);
        logAudit("box", boxId, "delete", summary, user);
        bumpRevision();
      });

      const state = broadcastSync({ action: "box_delete", summary, user, clientId: body.clientId });
      return sendJSON(res, 200, { ok: true, state });
    }

    // -------------------------------------------------------------------------
    // CUSTOM CATEGORIES
    // -------------------------------------------------------------------------
    if (method === "POST" && pathname === "/api/categories") {
      const body = await parseBody(req);
      const user = requireUser(req, body);
      const groupKey = String(body.groupKey || "");
      const name = String(body.name || "").trim();
      if (!["vehicleExpense", "generalExpense", "generalIncome"].includes(groupKey)) {
        return sendJSON(res, 400, { error: "Grupo de categoría inválido." });
      }
      if (!name) return sendJSON(res, 400, { error: "Ingresá un nombre para la categoría." });

      const existing = db.prepare("SELECT name FROM categories WHERE group_key = ? AND LOWER(name) = LOWER(?)").get(groupKey, name);
      if (existing) {
        return sendJSON(res, 200, { ok: true, name: existing.name, duplicate: true, state: buildFullState() });
      }

      const summary = `Agregó categoría "${name}"`;
      runTx(() => {
        db.prepare("INSERT INTO categories (id, group_key, name, created_by, created_at) VALUES (?, ?, ?, ?, ?)").run(uid("cat"), groupKey, name, user.id, nowISO());
        logAudit("category", null, "create", summary, user);
        bumpRevision();
      });

      const state = broadcastSync({ action: "category_add", summary, user, clientId: body.clientId });
      return sendJSON(res, 201, { ok: true, name, duplicate: false, state });
    }

    if (method === "DELETE" && pathname === "/api/categories") {
      const body = await parseBody(req);
      const user = requireUser(req, body);
      const groupKey = String(body.groupKey || "");
      const name = String(body.name || "").trim();
      const count = db.prepare("SELECT COUNT(*) AS c FROM categories WHERE group_key = ?").get(groupKey).c;
      if (count <= 1) return sendJSON(res, 400, { error: "Debe quedar al menos una categoría." });

      const summary = `Quitó categoría "${name}"`;
      runTx(() => {
        db.prepare("DELETE FROM categories WHERE group_key = ? AND name = ?").run(groupKey, name);
        logAudit("category", null, "delete", summary, user);
        bumpRevision();
      });

      const state = broadcastSync({ action: "category_delete", summary, user, clientId: body.clientId });
      return sendJSON(res, 200, { ok: true, state });
    }

    // -------------------------------------------------------------------------
    // BACKUP EXPORT / IMPORT / RESET
    // -------------------------------------------------------------------------
    if (method === "GET" && pathname === "/api/backup/export") {
      const full = buildFullState();
      // Inline JPEG photos as base64 dataUrl so the JSON backup is 100% self-contained
      for (const v of full.vehicles) {
        v.photos = v.photos.map((p) => {
          const fp = path.join(UPLOADS_DIR, path.basename(p.filename));
          let dataUrl = "";
          if (fs.existsSync(fp)) {
            const ext = path.extname(fp).toLowerCase();
            const mime = ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
            dataUrl = `data:${mime};base64,${fs.readFileSync(fp).toString("base64")}`;
          }
          return { ...p, dataUrl };
        });
      }
      res.writeHead(200, {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="autocaja_respaldo_${todayISO()}.json"`
      });
      res.end(JSON.stringify(full, null, 2));
      return;
    }

    if (method === "POST" && pathname === "/api/backup/import") {
      const body = await parseBody(req, 60 * 1024 * 1024);
      const user = requireUser(req, body);
      const backup = body.data;
      if (!backup || !Array.isArray(backup.boxes) || !Array.isArray(backup.vehicles) || !Array.isArray(backup.movements)) {
        return sendJSON(res, 400, { error: "Archivo de respaldo inválido." });
      }

      // Clean old upload files
      const oldPhotos = db.prepare("SELECT filename FROM vehicle_photos").all();
      const ts = nowISO();
      const savedNewFiles = [];

      try {
        runTx(() => {
          db.exec("DELETE FROM installments; DELETE FROM vehicle_photos; DELETE FROM movements; DELETE FROM vehicles; DELETE FROM boxes; DELETE FROM categories;");

          const insBox = db.prepare("INSERT INTO boxes (id, name, type, color, created_by, created_at, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
          for (const b of backup.boxes) {
            insBox.run(b.id || uid("box"), b.name, b.type || "otro", b.color || "#2563eb", b.createdBy || user.id, b.createdAt || ts, b.updatedBy || user.id, b.updatedAt || ts);
          }

          const cats = backup.categories || DEFAULT_CATEGORIES;
          const insCat = db.prepare("INSERT OR IGNORE INTO categories (id, group_key, name, created_by, created_at) VALUES (?, ?, ?, ?, ?)");
          for (const gk of ["vehicleExpense", "generalExpense", "generalIncome"]) {
            for (const cName of (cats[gk] || DEFAULT_CATEGORIES[gk])) {
              insCat.run(uid("cat"), gk, cName, user.id, ts);
            }
          }

          const insVeh = db.prepare(`
            INSERT INTO vehicles (
              id, status, brand, model, version, year, km, plate, type, color, fuel, transmission, doors,
              engine_number, chassis_number, purchase_date, purchase_price, seller_name, seller_phone,
              suggested_price, usd_ref, docs_json, notes, sale_date, sale_price, buyer_name, buyer_dni,
              buyer_phone, sale_notes, created_by, created_at, updated_by, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `);
          const insPh = db.prepare("INSERT INTO vehicle_photos (id, vehicle_id, filename, original_name, sort_order, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)");

          for (const v of backup.vehicles) {
            const vid = v.id || uid("veh");
            insVeh.run(
              vid, v.status || "disponible", v.brand, v.model, v.version || "", v.year || new Date().getFullYear(), v.km || 0,
              v.plate || "", v.type || "Auto", v.color || "", v.fuel || "Nafta", v.transmission || "Manual", String(v.doors || "5"),
              v.engineNumber || "", v.chassisNumber || "", v.purchaseDate || todayISO(), round2(v.purchasePrice),
              v.sellerName || "", v.sellerPhone || "", round2(v.suggestedPrice), round2(v.usdRef),
              JSON.stringify(v.docs || {}), v.notes || "",
              v.saleDate || null, v.salePrice ?? null, v.buyerName || null, v.buyerDni || null, v.buyerPhone || null, v.saleNotes || null,
              v.createdBy || user.id, v.createdAt || ts, v.updatedBy || user.id, v.updatedAt || ts
            );
            if (Array.isArray(v.photos)) {
              v.photos.forEach((ph, idx) => {
                if (ph.dataUrl) {
                  const sp = saveBase64PhotoToDisk(ph);
                  if (sp) {
                    savedNewFiles.push(sp.filename);
                    insPh.run(sp.id, vid, sp.filename, sp.originalName, idx, ph.createdBy || user.id, ph.createdAt || ts);
                  }
                }
              });
            }
          }

          const insMov = db.prepare("INSERT INTO movements (id, date, kind, category, subcategory, description, amount, box_id, vehicle_id, installment_id, partner_id, transfer_pair_id, group_id, created_by, created_at, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
          for (const m of backup.movements) {
            insMov.run(
              m.id || uid("mv"), m.date || todayISO(), m.kind, m.category, m.subcategory || "",
              m.description || "", round2(m.amount), m.boxId, m.vehicleId || null, m.installmentId || null, m.partnerId || null, m.transferPairId || null, m.groupId || null,
              m.createdBy || user.id, m.createdAt || ts, m.updatedBy || user.id, m.updatedAt || ts
            );
          }

          if (Array.isArray(backup.installments)) {
            const insInst = db.prepare("INSERT INTO installments (id, vehicle_id, direction, installment_number, total_installments, due_date, amount, paid_amount, status, paid_date, box_id, notes, created_by, created_at, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
            for (const inst of backup.installments) {
              insInst.run(
                inst.id || uid("inst"), inst.vehicleId, inst.direction || "cobrar",
                inst.installmentNumber || 1, inst.totalInstallments || 1,
                inst.dueDate || todayISO(), round2(inst.amount), round2(inst.paidAmount),
                inst.status || "pendiente", inst.paidDate || null, inst.boxId || null, inst.notes || "",
                inst.createdBy || user.id, inst.createdAt || ts, inst.updatedBy || user.id, inst.updatedAt || ts
              );
            }
          }

          setMeta("is_demo", "0");
          logAudit("backup", null, "update", "Restauró respaldo JSON completo", user);
          bumpRevision();
        });
        oldPhotos.forEach((p) => deletePhotoFile(p.filename));
      } catch (err) {
        savedNewFiles.forEach((fn) => deletePhotoFile(fn));
        throw err;
      }

      const state = broadcastSync({ action: "backup_import", summary: `${user.name} restauró un respaldo`, user, clientId: body.clientId });
      return sendJSON(res, 200, { ok: true, state });
    }

    if (method === "POST" && pathname === "/api/reset-empty") {
      const body = await parseBody(req).catch(() => ({}));
      const user = requireUser(req, body);
      const oldPhotos = db.prepare("SELECT filename FROM vehicle_photos").all();

      runTx(() => {
        db.exec("DELETE FROM installments; DELETE FROM vehicle_photos; DELETE FROM movements; DELETE FROM vehicles; DELETE FROM boxes; DELETE FROM categories; DELETE FROM audit_log;");
        seedDefaultBoxesAndCategories(user.id);
        setMeta("is_demo", "0");
        logAudit("system", null, "update", "Inició la base de datos en cero (conservando 5 cajas base)", user);
        bumpRevision();
      });
      oldPhotos.forEach((p) => deletePhotoFile(p.filename));

      const state = broadcastSync({ action: "reset_empty", summary: `${user.name} dejó el sistema en cero listo para operar`, user, clientId: body.clientId });
      return sendJSON(res, 200, { ok: true, state });
    }

    if (method === "POST" && pathname === "/api/reset-demo") {
      const body = await parseBody(req).catch(() => ({}));
      const user = requireUser(req, body);
      const oldPhotos = db.prepare("SELECT filename FROM vehicle_photos").all();

      runTx(() => {
        seedDemoData();
        logAudit("system", null, "update", "Cargó datos de ejemplo", user);
        bumpRevision();
      });
      oldPhotos.forEach((p) => deletePhotoFile(p.filename));

      const state = broadcastSync({ action: "reset_demo", summary: `${user.name} cargó los datos de ejemplo`, user, clientId: body.clientId });
      return sendJSON(res, 200, { ok: true, state });
    }

    // -------------------------------------------------------------------------
    // STATIC PWA FILES & DOWNLOADS
    // -------------------------------------------------------------------------
    if (method === "GET") {
      const rel = pathname === "/"
        ? "index.html"
        : pathname === "/descargar"
          ? "descargar.html"
          : pathname.replace(/^\/+/, "");
      const filePath = path.join(PUBLIC_DIR, rel);
      if (filePath.startsWith(PUBLIC_DIR) && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        const ext = path.extname(filePath).toLowerCase();
        const mimeMap = {
          ".html": "text/html; charset=utf-8",
          ".js": "application/javascript; charset=utf-8",
          ".webmanifest": "application/manifest+json; charset=utf-8",
          ".json": "application/json; charset=utf-8",
          ".svg": "image/svg+xml",
          ".png": "image/png",
          ".css": "text/css; charset=utf-8",
          ".apk": "application/vnd.android.package-archive",
          ".bat": "application/octet-stream"
        };
        const headers = {
          "Content-Type": mimeMap[ext] || "application/octet-stream",
          "Cache-Control": ext === ".html" || ext === ".js" ? "no-cache" : "public, max-age=86400"
        };
        if (ext === ".apk" || ext === ".bat") {
          headers["Content-Disposition"] = `attachment; filename="${path.basename(filePath)}"`;
        }
        res.writeHead(200, headers);
        fs.createReadStream(filePath).pipe(res);
        return;
      }
    }

    sendJSON(res, 404, { error: "Ruta no encontrada." });
  } catch (err) {
    const status = err.status || 500;
    sendJSON(res, status, { error: err.message || "Error interno del servidor." });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`AutoCaja server listening on http://${HOST}:${PORT} (DATA_DIR=${DATA_DIR})`);
});
