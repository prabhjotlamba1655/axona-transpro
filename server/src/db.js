import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(__dirname, '../data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

export const dbPath = path.join(dataDir, 'tms.db');
export const db = new DatabaseSync(dbPath);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function initDb() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS transporters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      contact TEXT,
      gstin TEXT,
      open_bal REAL DEFAULT 0,
      dr_cr TEXT DEFAULT 'CR',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS vehicles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      veh_no TEXT NOT NULL UNIQUE,
      veh_type TEXT NOT NULL,
      ownership TEXT NOT NULL CHECK(ownership IN ('OWN', 'MARKET')),
      transporter_id INTEGER REFERENCES transporters(id),
      capacity_tons REAL DEFAULT 0,
      current_km INTEGER DEFAULT 0,
      status TEXT DEFAULT 'ACTIVE'
    );

    CREATE TABLE IF NOT EXISTS drivers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      contact TEXT,
      license_no TEXT,
      open_bal REAL DEFAULT 0,
      dr_cr TEXT DEFAULT 'DR',
      fixed_allowance REAL DEFAULT 0,
      status TEXT DEFAULT 'ACTIVE'
    );

    CREATE TABLE IF NOT EXISTS parties (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      contact TEXT,
      gstin TEXT,
      city TEXT,
      open_bal REAL DEFAULT 0,
      dr_cr TEXT DEFAULT 'DR',
      credit_days INTEGER DEFAULT 30
    );

    CREATE TABLE IF NOT EXISTS expense_categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      mode TEXT DEFAULT 'Expenses'
    );

    CREATE TABLE IF NOT EXISTS pay_modes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE
    );

    CREATE TABLE IF NOT EXISTS ledger_accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      category TEXT NOT NULL,
      open_bal REAL DEFAULT 0,
      dr_cr TEXT DEFAULT 'NILL'
    );

    CREATE TABLE IF NOT EXISTS trips (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      trip_no TEXT NOT NULL UNIQUE,
      trip_date TEXT NOT NULL,
      veh_id INTEGER NOT NULL REFERENCES vehicles(id),
      driver_id INTEGER REFERENCES drivers(id),
      party_id INTEGER NOT NULL REFERENCES parties(id),
      transporter_id INTEGER REFERENCES transporters(id),
      origin TEXT NOT NULL,
      destination TEXT NOT NULL,
      lr_no TEXT,
      inv_no TEXT,
      st_meter INTEGER DEFAULT 0,
      end_meter INTEGER DEFAULT 0,
      trip_km INTEGER DEFAULT 0,
      freight_mode TEXT DEFAULT 'FIXED',
      load_wt REAL DEFAULT 0,
      unload_wt REAL DEFAULT 0,
      rate REAL DEFAULT 0,
      freight_amt REAL DEFAULT 0,
      holding_amt REAL DEFAULT 0,
      shortage_amt REAL DEFAULT 0,
      deduction_amt REAL DEFAULT 0,
      market_veh_rent REAL DEFAULT 0,
      fuel_ltr REAL DEFAULT 0,
      fuel_amt REAL DEFAULT 0,
      driver_adv_amt REAL DEFAULT 0,
      received_amt REAL DEFAULT 0,
      status TEXT DEFAULT 'COMPLETED',
      remarks TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS return_trips (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
      trip_date TEXT NOT NULL,
      origin TEXT NOT NULL,
      destination TEXT NOT NULL,
      party_id INTEGER NOT NULL REFERENCES parties(id),
      lr_no TEXT,
      freight_mode TEXT DEFAULT 'FIXED',
      unload_wt REAL DEFAULT 0,
      rate REAL DEFAULT 0,
      freight_amt REAL DEFAULT 0,
      holding_amt REAL DEFAULT 0,
      shortage_amt REAL DEFAULT 0,
      deduction_amt REAL DEFAULT 0,
      received_amt REAL DEFAULT 0,
      remarks TEXT
    );

    CREATE TABLE IF NOT EXISTS trip_expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      trip_id INTEGER REFERENCES trips(id) ON DELETE CASCADE,
      exp_date TEXT NOT NULL,
      category_name TEXT NOT NULL,
      amount REAL NOT NULL DEFAULT 0,
      pay_mode TEXT DEFAULT 'CASHBOOK',
      veh_id INTEGER REFERENCES vehicles(id),
      remark TEXT
    );

    CREATE TABLE IF NOT EXISTS driver_advances (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      trip_id INTEGER REFERENCES trips(id) ON DELETE SET NULL,
      adv_date TEXT NOT NULL,
      driver_id INTEGER NOT NULL REFERENCES drivers(id),
      mode TEXT DEFAULT 'CASHBOOK',
      from_account TEXT DEFAULT 'CASHBOOK',
      debit_amt REAL DEFAULT 0,
      credit_amt REAL DEFAULT 0,
      fuel_ltr REAL DEFAULT 0,
      remark TEXT
    );

    CREATE TABLE IF NOT EXISTS entrybook (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      voucher_no TEXT NOT NULL,
      entry_date TEXT NOT NULL,
      debit_account TEXT NOT NULL,
      credit_account TEXT NOT NULL,
      amount REAL NOT NULL,
      trip_id INTEGER REFERENCES trips(id) ON DELETE SET NULL,
      pay_mode TEXT DEFAULT 'CASHBOOK',
      remark TEXT,
      is_auto INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS vehicle_documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      veh_id INTEGER NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
      doc_type TEXT NOT NULL,
      doc_no TEXT,
      issue_date TEXT,
      expire_date TEXT NOT NULL,
      amount REAL DEFAULT 0,
      remark TEXT
    );

    CREATE TABLE IF NOT EXISTS maintenance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      maint_date TEXT NOT NULL,
      mode TEXT DEFAULT 'BILL',
      bill_no TEXT,
      vendor_name TEXT,
      job_work TEXT NOT NULL,
      veh_id INTEGER NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
      bill_amt REAL DEFAULT 0,
      paid_amt REAL DEFAULT 0,
      description TEXT
    );

    CREATE TABLE IF NOT EXISTS tyre_stock (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tx_date TEXT NOT NULL,
      tx_type TEXT NOT NULL CHECK(tx_type IN ('INWARD', 'OUTWARD')),
      tyre_no TEXT NOT NULL,
      qty INTEGER NOT NULL DEFAULT 1,
      veh_id INTEGER REFERENCES vehicles(id),
      st_km INTEGER DEFAULT 0,
      end_km INTEGER DEFAULT 0,
      old_tyre_no TEXT,
      unit_cost REAL DEFAULT 0,
      remark TEXT
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      inv_no TEXT NOT NULL UNIQUE,
      inv_date TEXT NOT NULL,
      party_id INTEGER NOT NULL REFERENCES parties(id),
      tax_type TEXT DEFAULT 'CGST_SGST',
      gst_rate REAL DEFAULT 5,
      taxable_value REAL DEFAULT 0,
      tax_amt REAL DEFAULT 0,
      grand_total REAL DEFAULT 0,
      trip_ids_json TEXT NOT NULL,
      status TEXT DEFAULT 'ISSUED',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS general_stock (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tx_date TEXT NOT NULL,
      tx_type TEXT NOT NULL CHECK(tx_type IN ('INWARD', 'OUTWARD')),
      item_name TEXT NOT NULL,
      qty REAL NOT NULL DEFAULT 1,
      unit TEXT DEFAULT 'PCS',
      veh_id INTEGER REFERENCES vehicles(id),
      unit_cost REAL DEFAULT 0,
      remark TEXT
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('ADMIN', 'ACCOUNTANT', 'DISPATCHER')),
      full_name TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS trip_drops (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
      drop_no INTEGER DEFAULT 1,
      party_id INTEGER NOT NULL REFERENCES parties(id),
      destination TEXT NOT NULL,
      lr_no TEXT,
      load_wt REAL DEFAULT 0,
      unload_wt REAL DEFAULT 0,
      rate REAL DEFAULT 0,
      freight_amt REAL DEFAULT 0,
      holding_amt REAL DEFAULT 0,
      shortage_amt REAL DEFAULT 0,
      deduction_amt REAL DEFAULT 0,
      received_amt REAL DEFAULT 0,
      pod_received INTEGER DEFAULT 0,
      remarks TEXT
    );

    CREATE TABLE IF NOT EXISTS ulip_config (
      id INTEGER PRIMARY KEY CHECK(id = 1),
      mode TEXT DEFAULT 'SANDBOX',
      base_url TEXT DEFAULT 'https://www.ulipstaging.dpiit.gov.in/ulip/v1.0.0',
      username TEXT DEFAULT '',
      password TEXT DEFAULT '',
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS ulip_challans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      veh_id INTEGER NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
      trip_id INTEGER REFERENCES trips(id) ON DELETE SET NULL,
      challan_no TEXT NOT NULL UNIQUE,
      challan_date TEXT NOT NULL,
      amount REAL NOT NULL DEFAULT 0,
      offence TEXT,
      location TEXT,
      status TEXT DEFAULT 'PENDING'
    );

    CREATE TABLE IF NOT EXISTS ulip_ewb_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      trip_id INTEGER REFERENCES trips(id) ON DELETE SET NULL,
      ewb_no TEXT NOT NULL,
      valid_upto TEXT,
      from_place TEXT,
      to_place TEXT,
      invoice_no TEXT,
      status TEXT DEFAULT 'ACTIVE'
    );
  `);

  // Safe migrations for trips columns
  const cols = new Set(db.prepare('PRAGMA table_info(trips)').all().map(c => c.name));
  if (!cols.has('pod_received')) db.exec('ALTER TABLE trips ADD COLUMN pod_received INTEGER DEFAULT 0;');
  if (!cols.has('pod_date')) db.exec('ALTER TABLE trips ADD COLUMN pod_date TEXT;');
  if (!cols.has('pod_file')) db.exec('ALTER TABLE trips ADD COLUMN pod_file TEXT;');
  if (!cols.has('is_locked')) db.exec('ALTER TABLE trips ADD COLUMN is_locked INTEGER DEFAULT 0;');
  if (!cols.has('tds_amt')) db.exec('ALTER TABLE trips ADD COLUMN tds_amt REAL DEFAULT 0;');
  if (!cols.has('ewb_no')) db.exec('ALTER TABLE trips ADD COLUMN ewb_no TEXT;');
  if (!cols.has('ewb_valid_upto')) db.exec('ALTER TABLE trips ADD COLUMN ewb_valid_upto TEXT;');

  const drvCols = new Set(db.prepare('PRAGMA table_info(drivers)').all().map(c => c.name));
  if (!drvCols.has('dl_verified')) db.exec('ALTER TABLE drivers ADD COLUMN dl_verified INTEGER DEFAULT 0;');
  if (!drvCols.has('dl_valid_upto')) db.exec('ALTER TABLE drivers ADD COLUMN dl_valid_upto TEXT;');

  const count = db.prepare('SELECT COUNT(*) as c FROM vehicles').get().c;
  if (count === 0) {
    seedData();
  }
  seedEnterpriseExtras();
}

function seedEnterpriseExtras() {
  if (db.prepare('SELECT COUNT(*) as c FROM users').get().c === 0) {
    const insUser = db.prepare('INSERT INTO users (username, password, role, full_name) VALUES (?, ?, ?, ?)');
    insUser.run('admin', '1234', 'ADMIN', 'Fleet Director (Admin)');
    insUser.run('accountant', '1234', 'ACCOUNTANT', 'Senior Accountant');
    insUser.run('dispatcher', '1234', 'DISPATCHER', 'Operations Dispatcher');
  }

  if (db.prepare('SELECT COUNT(*) as c FROM driver_advances').get().c === 0) {
    const insAdv = db.prepare(`
      INSERT INTO driver_advances (trip_id, adv_date, driver_id, mode, from_account, debit_amt, credit_amt, fuel_ltr, remark)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insAdv.run(1, '2026-11-02', 1, 'CASHBOOK', 'CASHBOOK', 12000, 0, 0, 'Trip advance Mumbai-Delhi');
    insAdv.run(1, '2026-11-05', 1, 'TRIP SETTLEMENT', 'CASHBOOK', 0, 10100, 0, 'Toll & allowance bills submitted');
    insAdv.run(2, '2026-11-05', 2, 'CASHBOOK', 'CASHBOOK', 10000, 0, 0, 'Trip advance Pune-Chennai');
    insAdv.run(2, '2026-11-08', 2, 'TRIP SETTLEMENT', 'CASHBOOK', 0, 7700, 0, 'Bills settled');
    insAdv.run(3, '2026-11-08', 3, 'DIESEL ISSUE', 'DIESEL-ISSUE', 9000, 0, 95, 'En-route diesel & cash');
  }

  if (db.prepare('SELECT COUNT(*) as c FROM general_stock').get().c === 0) {
    const insStk = db.prepare(`
      INSERT INTO general_stock (tx_date, tx_type, item_name, qty, unit, veh_id, unit_cost, remark)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insStk.run('2026-11-01', 'INWARD', 'AdBlue / DEF (20L Bucket)', 25, 'BKT', null, 1150, 'Workshop bulk purchase');
    insStk.run('2026-11-03', 'INWARD', '15W40 Engine Oil (Ltr)', 200, 'LTR', null, 285, 'Castrol CRB');
    insStk.run('2026-11-12', 'OUTWARD', '15W40 Engine Oil (Ltr)', 24, 'LTR', 1, 285, '140k km oil change');
    insStk.run('2026-11-26', 'OUTWARD', 'AdBlue / DEF (20L Bucket)', 2, 'BKT', 4, 1150, 'DEF top-up');
  }

  if (db.prepare('SELECT COUNT(*) as c FROM invoices').get().c === 0) {
    db.prepare(`
      INSERT INTO invoices (inv_no, inv_date, party_id, tax_type, gst_rate, taxable_value, tax_amt, grand_total, trip_ids_json, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('INV-2601/26-27', '2026-11-12', 1, 'CGST_SGST', 5, 201500, 10075, 211575, '[1,4]', 'ISSUED');

    // Mark settled trips as POD received & locked
    db.prepare("UPDATE trips SET pod_received = 1, pod_date = trip_date, is_locked = 1 WHERE status = 'SETTLED'").run();
  }

  if (db.prepare('SELECT COUNT(*) as c FROM trip_drops').get().c === 0) {
    const insDrop = db.prepare(`
      INSERT INTO trip_drops (trip_id, drop_no, party_id, destination, lr_no, load_wt, unload_wt, rate, freight_amt, holding_amt, shortage_amt, deduction_amt, received_amt, pod_received, remarks)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    // Multi-drop sample on TRP-2611 (Bengaluru -> Pune)
    insDrop.run(11, 2, 2, 'Satara Depot', 'LR-1011-D2', 12.0, 12.0, 2200, 26400, 0, 0, 0, 15000, 1, 'Drop 2 cement bags');
  }

  if (db.prepare('SELECT COUNT(*) as c FROM ulip_config').get().c === 0) {
    db.prepare('INSERT INTO ulip_config (id, mode, base_url) VALUES (1, ?, ?)').run(
      'SANDBOX',
      'https://www.ulipstaging.dpiit.gov.in/ulip/v1.0.0'
    );
  }

  if (db.prepare('SELECT COUNT(*) as c FROM ulip_challans').get().c === 0) {
    const insCh = db.prepare('INSERT INTO ulip_challans (veh_id, trip_id, challan_no, challan_date, amount, offence, location, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    insCh.run(1, 1, 'RJ14-CH-90812', '2026-11-03', 2000, 'Over Speeding (NH-48)', 'Behror Toll, RJ', 'PENDING');
    insCh.run(8, 4, 'HR26-CH-44109', '2026-11-11', 5000, 'Over Height / Lane Violation', 'Gurugram Expressway', 'PENDING');
  }
}

function seedData() {
  const expCats = [
    ['BORDER-EXP', 'Expenses'], ['CASH TOLL', 'Expenses'], ['FASTAG', 'Expenses'],
    ['DIESEL GIVE -VEH', 'Expenses'], ['DRIVER-FIX', 'Expenses'], ['DRIVER-SALARY', 'Expenses'],
    ['EXTRA-LOAD', 'Expenses'], ['FOODING', 'Expenses'], ['KATA-EXP', 'Expenses'],
    ['MECHANICAL', 'Expenses'], ['PARKING-EXP', 'Expenses'], ['PUNCTURE', 'Expenses'],
    ['SPARE PARTS', 'Expenses'], ['CHALLAN EXP', 'Expenses'], ['COMMISSION', 'Expenses'],
    ['OFFICE-EXP', 'Expenses'], ['GENERAL-EXP', 'Expenses'], ['CASHBOOK EXP', 'General']
  ];
  const insExp = db.prepare('INSERT INTO expense_categories (name, mode) VALUES (?, ?)');
  expCats.forEach(([n, m]) => insExp.run(n, m));

  const payModes = [
    'CASHBOOK', 'BANK TRANSFER', 'ACCOUNT PAY', 'FASTAG A/C', 'DIESEL ISSUE',
    'DIESEL SETTLE', 'PARTY PAYMENT REC', 'TRIP SETTLEMENT', 'TDS', 'TOPAY', 'GENERAL'
  ];
  const insPM = db.prepare('INSERT INTO pay_modes (name) VALUES (?)');
  payModes.forEach(p => insPM.run(p));

  const ledgers = [
    ['FREIGHT-BOOKED', 'INCOME', 0, 'NILL'],
    ['HOLDING', 'INCOME', 0, 'NILL'],
    ['CASHBOOK', 'GENERAL', 450000, 'DR'],
    ['HDFC BANK', 'GENERAL', 2850000, 'DR'],
    ['FASTAG WALLET', 'GENERAL', 125000, 'DR'],
    ['DIESEL-ISSUE', 'GENERAL', 0, 'NILL'],
    ['TRIP FUEL EXPENSES', 'EXPENSES', 0, 'NILL'],
    ['TOLL & BORDER EXP', 'EXPENSES', 0, 'NILL'],
    ['VEHICLE MAINTENANCE', 'EXPENSES', 0, 'NILL'],
    ['DRIVER-FIX', 'EXPENSES', 0, 'NILL'],
    ['SHORTAGE / DAMAGE EXP', 'EXPENSES', 0, 'NILL'],
    ['TDS -EXP', 'EXPENSES', 0, 'NILL'],
    ['MARKET VEH HIRE', 'EXPENSES', 0, 'NILL']
  ];
  const insLed = db.prepare('INSERT INTO ledger_accounts (name, category, open_bal, dr_cr) VALUES (?, ?, ?, ?)');
  ledgers.forEach(l => insLed.run(...l));

  const transporters = [
    ['Shree Balaji Roadlines', '9820112233', '27AABCS1234F1Z5', 0, 'CR'],
    ['Punjab National Carriers', '9811445566', '07AABCP5678G1Z2', 0, 'CR'],
    ['Deccan Fleet Logistics', '9845099887', '29AABCD9012H1Z8', 0, 'CR']
  ];
  const insTrans = db.prepare('INSERT INTO transporters (name, contact, gstin, open_bal, dr_cr) VALUES (?, ?, ?, ?, ?)');
  transporters.forEach(t => insTrans.run(...t));

  const vehicles = [
    ['MH-12-TR-4501', '32FT MXL Container', 'OWN', null, 18, 142500],
    ['MH-12-TR-4502', '32FT MXL Container', 'OWN', null, 18, 118400],
    ['MH-04-JK-8821', '40FT Trailer', 'OWN', null, 35, 205100],
    ['MH-04-JK-8822', '40FT Trailer', 'OWN', null, 35, 189300],
    ['GJ-01-HT-3310', '14-Wheeler Taurus', 'OWN', null, 28, 96200],
    ['DL-01-GC-7741', '22FT Open Truck', 'OWN', null, 15, 164800],
    ['KA-01-AG-5509', '32FT SXL Container', 'OWN', null, 14, 78900],
    ['RJ-14-MK-9011', '40FT Trailer', 'MARKET', 1, 35, 0],
    ['PB-10-MK-6120', '14-Wheeler Taurus', 'MARKET', 2, 28, 0],
    ['TS-07-MK-3199', '32FT MXL Container', 'MARKET', 3, 18, 0]
  ];
  const insVeh = db.prepare('INSERT INTO vehicles (veh_no, veh_type, ownership, transporter_id, capacity_tons, current_km) VALUES (?, ?, ?, ?, ?, ?)');
  vehicles.forEach(v => insVeh.run(...v));

  const drivers = [
    ['Ramesh Yadav', '9822100101', 'MH12-201800451', 0, 'DR', 3500],
    ['Suresh Patil', '9822100102', 'MH12-201900812', 0, 'DR', 3500],
    ['Harpreet Singh', '9815100103', 'PB10-201600319', 0, 'DR', 4000],
    ['Mahesh Chauhan', '9898100104', 'GJ01-202000112', 0, 'DR', 3200],
    ['Vikram Rathore', '9829100105', 'RJ14-201700674', 0, 'DR', 3800],
    ['Anil Kumar', '9811100106', 'DL01-202100290', 0, 'DR', 3000],
    ['Prakash Nair', '9845100107', 'KA01-201800540', 0, 'DR', 3200],
    ['Market Driver', '9000000000', 'MARKET', 0, 'DR', 0]
  ];
  const insDrv = db.prepare('INSERT INTO drivers (name, contact, license_no, open_bal, dr_cr, fixed_allowance) VALUES (?, ?, ?, ?, ?, ?)');
  drivers.forEach(d => insDrv.run(...d));

  const parties = [
    ['Tata Steel Downstream Ltd', '022-66658282', '27AAACT2727Q1ZW', 'Mumbai', 120000, 'DR', 30],
    ['UltraTech Cement Corp', '022-66917800', '27AAACU1234K1Z1', 'Pune', 85000, 'DR', 45],
    ['Reliance Retail Logistics', '022-35555000', '27AAACR5055K1Z4', 'Navi Mumbai', 0, 'DR', 30],
    ['Hindalco Industries', '022-66917000', '27AAACH1122M1Z9', 'Nagpur', 45000, 'DR', 30],
    ['Asian Paints Supply Chain', '022-62181000', '27AAACA3344L1Z6', 'Mumbai', 0, 'DR', 15],
    ['JSW Steel Logistics', '0839-2250120', '29AAACJ4455N1Z3', 'Bengaluru', 95000, 'DR', 45]
  ];
  const insParty = db.prepare('INSERT INTO parties (name, contact, gstin, city, open_bal, dr_cr, credit_days) VALUES (?, ?, ?, ?, ?, ?, ?)');
  parties.forEach(p => insParty.run(...p));

  const trips = [
    // trip_no, date, veh_id, driver_id, party_id, transporter_id, origin, dest, lr, inv, st_km, end_km, km, mode, lwt, uwt, rate, freight, hold, short, ded, mkt_rent, fuel_ltr, fuel_amt, drv_adv, rec_amt, status
    ['TRP-2601', '2026-11-02', 1, 1, 1, null, 'Mumbai', 'Delhi', 'LR-1001', 'INV-2601', 140000, 141420, 1420, 'FIXED', 17.8, 17.8, 0, 92000, 3000, 0, 500, 0, 360, 33120, 12000, 94500, 'SETTLED'],
    ['TRP-2602', '2026-11-05', 2, 2, 2, null, 'Pune', 'Chennai', 'LR-1002', 'INV-2602', 116100, 117300, 1200, 'PER_TON', 18.0, 17.9, 4400, 79200, 0, 440, 0, 0, 310, 28520, 10000, 78760, 'SETTLED'],
    ['TRP-2603', '2026-11-08', 3, 3, 3, null, 'Mumbai', 'Bengaluru', 'LR-1003', 'INV-2603', 202500, 203480, 980, 'FIXED', 32.0, 32.0, 0, 78000, 2000, 0, 0, 0, 280, 25760, 9000, 60000, 'BILLED'],
    ['TRP-2604', '2026-11-11', 8, 8, 1, 1, 'Mumbai', 'Delhi', 'LR-1004', 'INV-2604', 0, 0, 1420, 'FIXED', 34.0, 34.0, 0, 108000, 0, 0, 1000, 88000, 0, 0, 0, 107000, 'SETTLED'],
    ['TRP-2605', '2026-11-14', 4, 4, 4, null, 'Nagpur', 'Kolkata', 'LR-1005', 'INV-2605', 187200, 188320, 1120, 'FIXED', 33.5, 33.2, 0, 88000, 4000, 1200, 0, 0, 330, 30360, 11000, 90800, 'SETTLED'],
    ['TRP-2606', '2026-11-17', 5, 5, 6, null, 'Ahmedabad', 'Bengaluru', 'LR-1006', 'INV-2606', 94000, 95480, 1480, 'PER_TON', 27.0, 27.0, 3600, 97200, 0, 0, 500, 0, 395, 36340, 14000, 70000, 'BILLED'],
    ['TRP-2607', '2026-11-20', 6, 6, 5, null, 'Mumbai', 'Delhi', 'LR-1007', 'INV-2607', 162500, 163920, 1420, 'FIXED', 14.5, 14.5, 0, 74000, 0, 0, 0, 0, 340, 31280, 10000, 74000, 'SETTLED'],
    ['TRP-2608', '2026-11-22', 9, 8, 2, 2, 'Pune', 'Chennai', 'LR-1008', 'INV-2608', 0, 0, 1200, 'PER_TON', 28.0, 28.0, 3800, 106400, 2000, 0, 0, 92000, 0, 0, 0, 80000, 'BILLED'],
    ['TRP-2609', '2026-11-25', 7, 7, 3, null, 'Bengaluru', 'Hyderabad', 'LR-1009', 'INV-2609', 77500, 78080, 580, 'FIXED', 14.0, 14.0, 0, 42000, 0, 0, 0, 0, 145, 13340, 5000, 42000, 'SETTLED'],
    ['TRP-2610', '2026-11-28', 1, 1, 5, null, 'Delhi', 'Mumbai', 'LR-1010', 'INV-2610', 141420, 142500, 1080, 'FIXED', 17.5, 17.5, 0, 79000, 0, 0, 0, 0, 290, 26680, 9500, 50000, 'BILLED'],
    ['TRP-2611', '2026-12-01', 3, 3, 6, null, 'Bengaluru', 'Pune', 'LR-1011', 'INV-2611', 203480, 204320, 840, 'FIXED', 34.0, 33.8, 0, 69000, 1500, 600, 0, 0, 240, 22080, 8000, 35000, 'COMPLETED'],
    ['TRP-2612', '2026-12-03', 10, 8, 4, 3, 'Nagpur', 'Kolkata', 'LR-1012', 'INV-2612', 0, 0, 1120, 'FIXED', 18.0, 18.0, 0, 76000, 0, 0, 0, 66000, 0, 0, 0, 0, 'COMPLETED'],
    ['TRP-2613', '2026-12-05', 2, 2, 1, null, 'Chennai', 'Mumbai', 'LR-1013', 'INV-2613', 117300, 118400, 1100, 'FIXED', 18.0, 18.0, 0, 84000, 0, 0, 0, 0, 285, 26220, 9000, 0, 'IN_TRANSIT'],
    ['TRP-2614', '2026-12-06', 5, 5, 3, null, 'Ahmedabad', 'Bengaluru', 'LR-1014', 'INV-2614', 95480, 96200, 720, 'FIXED', 26.5, 26.5, 0, 62000, 0, 0, 0, 0, 195, 17940, 7500, 0, 'IN_TRANSIT']
  ];

  const insTrip = db.prepare(`
    INSERT INTO trips (
      trip_no, trip_date, veh_id, driver_id, party_id, transporter_id,
      origin, destination, lr_no, inv_no, st_meter, end_meter, trip_km,
      freight_mode, load_wt, unload_wt, rate, freight_amt, holding_amt,
      shortage_amt, deduction_amt, market_veh_rent, fuel_ltr, fuel_amt,
      driver_adv_amt, received_amt, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  trips.forEach(t => insTrip.run(...t));

  // Return trips on selected outbound trips
  const retTrips = [
    [1, '2026-11-05', 'Delhi', 'Mumbai', 3, 'LR-R101', 'FIXED', 17.0, 0, 68000, 0, 0, 0, 68000, 'Return electronics load'],
    [2, '2026-11-08', 'Chennai', 'Pune', 5, 'LR-R102', 'FIXED', 16.5, 0, 56000, 1500, 0, 0, 57500, 'Return paint drums'],
    [5, '2026-11-18', 'Kolkata', 'Nagpur', 1, 'LR-R105', 'FIXED', 30.0, 0, 72000, 0, 0, 500, 71500, 'Return steel coils'],
    [7, '2026-11-23', 'Delhi', 'Mumbai', 3, 'LR-R107', 'FIXED', 14.0, 0, 59000, 0, 0, 0, 59000, 'Return FMCG']
  ];
  const insRet = db.prepare(`
    INSERT INTO return_trips (
      trip_id, trip_date, origin, destination, party_id, lr_no,
      freight_mode, unload_wt, rate, freight_amt, holding_amt,
      shortage_amt, deduction_amt, received_amt, remarks
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  retTrips.forEach(r => insRet.run(...r));

  // Trip expenses (Tolls, Border, Driver Fix, Loading/Unloading, Mechanical)
  const tripExps = [
    [1, '2026-11-03', 'FASTAG', 4800, 'FASTAG A/C', 1, 'NH48 tolls'],
    [1, '2026-11-04', 'DRIVER-FIX', 3500, 'CASHBOOK', 1, 'Driver trip allowance'],
    [1, '2026-11-04', 'BORDER-EXP', 1800, 'CASHBOOK', 1, 'RJ/HR border'],
    [2, '2026-11-06', 'FASTAG', 4200, 'FASTAG A/C', 2, 'Toll charges'],
    [2, '2026-11-07', 'DRIVER-FIX', 3500, 'CASHBOOK', 2, 'Driver allowance'],
    [3, '2026-11-09', 'FASTAG', 3600, 'FASTAG A/C', 3, 'Mumbai-BLR tolls'],
    [3, '2026-11-10', 'DRIVER-FIX', 4000, 'CASHBOOK', 3, 'Driver allowance'],
    [5, '2026-11-15', 'FASTAG', 3900, 'FASTAG A/C', 4, 'Highway tolls'],
    [5, '2026-11-16', 'BORDER-EXP', 2200, 'CASHBOOK', 4, 'WB border'],
    [5, '2026-11-16', 'DRIVER-FIX', 3200, 'CASHBOOK', 4, 'Driver allowance'],
    [6, '2026-11-18', 'FASTAG', 5100, 'FASTAG A/C', 5, 'Tolls'],
    [6, '2026-11-19', 'DRIVER-FIX', 3800, 'CASHBOOK', 5, 'Driver allowance'],
    [7, '2026-11-21', 'FASTAG', 4600, 'FASTAG A/C', 6, 'Tolls'],
    [7, '2026-11-21', 'DRIVER-FIX', 3000, 'CASHBOOK', 6, 'Driver allowance'],
    [9, '2026-11-25', 'FASTAG', 1900, 'FASTAG A/C', 7, 'Tolls'],
    [9, '2026-11-25', 'DRIVER-FIX', 2500, 'CASHBOOK', 7, 'Driver allowance'],
    [10, '2026-11-29', 'FASTAG', 4500, 'FASTAG A/C', 1, 'Tolls'],
    [10, '2026-11-29', 'DRIVER-FIX', 3500, 'CASHBOOK', 1, 'Driver allowance'],
    [11, '2026-12-01', 'FASTAG', 3100, 'FASTAG A/C', 3, 'Tolls'],
    [11, '2026-12-02', 'DRIVER-FIX', 3500, 'CASHBOOK', 3, 'Driver allowance'],
    [13, '2026-12-05', 'FASTAG', 3900, 'FASTAG A/C', 2, 'Tolls'],
    [14, '2026-12-06', 'FASTAG', 2900, 'FASTAG A/C', 5, 'Tolls']
  ];
  const insTE = db.prepare('INSERT INTO trip_expenses (trip_id, exp_date, category_name, amount, pay_mode, veh_id, remark) VALUES (?, ?, ?, ?, ?, ?, ?)');
  tripExps.forEach(e => insTE.run(...e));

  // Vehicle Documents (mix of Valid, Expiring Soon, Expired relative to 2026-12-08)
  const docs = [
    [1, 'INSURANCE', 'INS-99401', '2025-12-20', '2026-12-20', 42000, 'ICICI Lombard Comprehensive'],
    [1, 'FITNESS', 'FIT-4501', '2025-11-01', '2026-11-30', 3500, 'RTO Pune - EXPIRED'],
    [2, 'PERMIT', 'NP-4502', '2026-01-10', '2027-01-09', 16500, 'National Permit'],
    [2, 'POLLUTION', 'PUC-8812', '2026-06-15', '2026-12-15', 600, 'Due in 7 days'],
    [3, 'INSURANCE', 'INS-88210', '2026-03-01', '2027-02-28', 68000, 'New India Assurance'],
    [4, 'FITNESS', 'FIT-8822', '2026-02-15', '2027-02-14', 4200, 'RTO Thane'],
    [5, 'ROAD_TAX', 'TAX-3310', '2026-09-01', '2026-12-25', 14500, 'Quarterly Road Tax'],
    [6, 'INSURANCE', 'INS-77410', '2026-05-10', '2027-05-09', 36000, 'HDFC Ergo']
  ];
  const insDoc = db.prepare('INSERT INTO vehicle_documents (veh_id, doc_type, doc_no, issue_date, expire_date, amount, remark) VALUES (?, ?, ?, ?, ?, ?, ?)');
  docs.forEach(d => insDoc.run(...d));

  // Vehicle Maintenance
  const maints = [
    ['2026-11-12', 'PAID', 'MNT-101', 'Ashok Leyland Service', 'Engine Oil & Filter Service', 1, 14500, 14500, 'Scheduled 140k km service'],
    ['2026-11-19', 'PAID', 'MNT-102', 'BharatBenz Workshop', 'Brake Pad & Air Valve', 3, 22400, 22400, 'Front axle brake overhaul'],
    ['2026-11-26', 'BILL', 'MNT-103', 'Shree Ganesh Motors', 'AdBlue / DEF System Work', 4, 18500, 10000, 'Sensor replacement'],
    ['2026-12-02', 'PAID', 'MNT-104', 'Highway Auto Electric', 'AC & Alternator Repair', 2, 9200, 9200, 'Alternator rewinding']
  ];
  const insMaint = db.prepare('INSERT INTO maintenance (maint_date, mode, bill_no, vendor_name, job_work, veh_id, bill_amt, paid_amt, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
  maints.forEach(m => insMaint.run(...m));

  // Tyre Stock
  const tyres = [
    ['2026-11-01', 'INWARD', 'MRF-295-80-001', 4, null, 0, 0, null, 24500, 'New MRF Steel Muscle batch'],
    ['2026-11-01', 'INWARD', 'APOLLO-295-002', 4, null, 0, 0, null, 23000, 'Apollo EnduRace'],
    ['2026-11-10', 'OUTWARD', 'MRF-295-80-001', 2, 1, 140800, 142500, 'JK-OLD-881', 24500, 'Fitted rear left axle'],
    ['2026-11-24', 'OUTWARD', 'APOLLO-295-002', 2, 3, 202900, 204320, 'CEAT-OLD-412', 23000, 'Fitted trailer axle 2']
  ];
  const insTyre = db.prepare('INSERT INTO tyre_stock (tx_date, tx_type, tyre_no, qty, veh_id, st_km, end_km, old_tyre_no, unit_cost, remark) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  tyres.forEach(t => insTyre.run(...t));

  // Double-Entry Ledger Entrybook samples
  const entries = [
    ['VCH-001', '2026-11-05', 'HDFC BANK', 'Tata Steel Downstream Ltd', 94500, 1, 'PARTY PAYMENT REC', 'Settlement for TRP-2601', 1],
    ['VCH-002', '2026-11-08', 'HDFC BANK', 'UltraTech Cement Corp', 78760, 2, 'PARTY PAYMENT REC', 'Settlement for TRP-2602', 1],
    ['VCH-003', '2026-11-11', 'Shree Balaji Roadlines', 'HDFC BANK', 88000, 4, 'ACCOUNT PAY', 'Market vehicle hire paid TRP-2604', 1],
    ['VCH-004', '2026-11-12', 'VEHICLE MAINTENANCE', 'CASHBOOK', 14500, null, 'CASHBOOK', 'MNT-101 Ashok Leyland Service', 1],
    ['VCH-005', '2026-11-18', 'HDFC BANK', 'Hindalco Industries', 90800, 5, 'PARTY PAYMENT REC', 'Settlement for TRP-2605', 1],
    ['VCH-006', '2026-11-22', 'Punjab National Carriers', 'HDFC BANK', 60000, 8, 'ACCOUNT PAY', 'Part payment for TRP-2608', 1]
  ];
  const insEnt = db.prepare('INSERT INTO entrybook (voucher_no, entry_date, debit_account, credit_account, amount, trip_id, pay_mode, remark, is_auto) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
  entries.forEach(e => insEnt.run(...e));
}
