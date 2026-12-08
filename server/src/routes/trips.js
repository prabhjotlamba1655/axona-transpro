import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db } from '../db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const podsDir = path.resolve(__dirname, '../../data/pods');
if (!fs.existsSync(podsDir)) fs.mkdirSync(podsDir, { recursive: true });

const router = Router();

router.get('/', (req, res) => {
  const rows = db.prepare(`
    SELECT
      t.*,
      v.veh_no, v.veh_type, v.ownership,
      d.name AS driver_name,
      p.name AS party_name,
      tr.name AS transporter_name,
      COALESCE((SELECT SUM(freight_amt + holding_amt - shortage_amt - deduction_amt) FROM return_trips WHERE trip_id = t.id), 0) AS ret_net_rev,
      COALESCE((SELECT SUM(received_amt) FROM return_trips WHERE trip_id = t.id), 0) AS ret_received,
      COALESCE((SELECT SUM(freight_amt + holding_amt - shortage_amt - deduction_amt) FROM trip_drops WHERE trip_id = t.id), 0) AS drop_net_rev,
      COALESCE((SELECT SUM(received_amt) FROM trip_drops WHERE trip_id = t.id), 0) AS drop_received,
      COALESCE((SELECT COUNT(*) FROM trip_drops WHERE trip_id = t.id), 0) AS drop_count,
      COALESCE((SELECT SUM(amount) FROM trip_expenses WHERE trip_id = t.id), 0) AS trip_exp_amt
    FROM trips t
    JOIN vehicles v ON v.id = t.veh_id
    JOIN parties p ON p.id = t.party_id
    LEFT JOIN drivers d ON d.id = t.driver_id
    LEFT JOIN transporters tr ON tr.id = t.transporter_id
    ORDER BY t.trip_date DESC, t.id DESC
  `).all().map(t => {
    const outbound_net = t.freight_amt + t.holding_amt - t.shortage_amt - t.deduction_amt;
    const total_revenue = outbound_net + t.ret_net_rev + t.drop_net_rev;
    const total_cost = t.fuel_amt + t.trip_exp_amt + t.market_veh_rent;
    const net_profit = total_revenue - total_cost;
    const pending_amt = Math.max(0, total_revenue - (t.received_amt + t.ret_received + t.drop_received));
    return { ...t, outbound_net, total_revenue, total_cost, net_profit, pending_amt };
  });
  res.json(rows);
});

router.get('/:id', (req, res) => {
  const id = Number(req.params.id);
  const trip = db.prepare(`
    SELECT t.*, v.veh_no, v.veh_type, v.ownership, d.name AS driver_name,
      p.name AS party_name, p.gstin AS party_gstin, p.city AS party_city, p.contact AS party_contact,
      tr.name AS transporter_name
    FROM trips t
    JOIN vehicles v ON v.id = t.veh_id
    JOIN parties p ON p.id = t.party_id
    LEFT JOIN drivers d ON d.id = t.driver_id
    LEFT JOIN transporters tr ON tr.id = t.transporter_id
    WHERE t.id = ?
  `).get(id);
  if (!trip) return res.status(404).json({ error: 'Trip not found' });

  const return_trips = db.prepare(`
    SELECT rt.*, p.name AS party_name
    FROM return_trips rt
    JOIN parties p ON p.id = rt.party_id
    WHERE rt.trip_id = ?
  `).all(id);

  const drops = db.prepare(`
    SELECT td.*, p.name AS party_name
    FROM trip_drops td
    JOIN parties p ON p.id = td.party_id
    WHERE td.trip_id = ?
    ORDER BY td.drop_no ASC, td.id ASC
  `).all(id);

  const expenses = db.prepare('SELECT * FROM trip_expenses WHERE trip_id = ? ORDER BY exp_date DESC').all(id);
  res.json({ trip, return_trips, drops, expenses });
});

router.post('/', (req, res) => {
  const b = req.body;
  const tripNo = b.trip_no || `TRP-${Date.now().toString().slice(-5)}`;
  const tripKm = Number(b.trip_km) || Math.max(0, (Number(b.end_meter) || 0) - (Number(b.st_meter) || 0));

  const info = db.prepare(`
    INSERT INTO trips (
      trip_no, trip_date, veh_id, driver_id, party_id, transporter_id,
      origin, destination, lr_no, inv_no, st_meter, end_meter, trip_km,
      freight_mode, load_wt, unload_wt, rate, freight_amt, holding_amt,
      shortage_amt, deduction_amt, market_veh_rent, fuel_ltr, fuel_amt,
      driver_adv_amt, received_amt, status, remarks, ewb_no, ewb_valid_upto
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    tripNo, b.trip_date, Number(b.veh_id), b.driver_id ? Number(b.driver_id) : null,
    Number(b.party_id), b.transporter_id ? Number(b.transporter_id) : null,
    b.origin, b.destination, b.lr_no || '', b.inv_no || '',
    Number(b.st_meter) || 0, Number(b.end_meter) || 0, tripKm,
    b.freight_mode || 'FIXED', Number(b.load_wt) || 0, Number(b.unload_wt) || 0, Number(b.rate) || 0,
    Number(b.freight_amt) || 0, Number(b.holding_amt) || 0, Number(b.shortage_amt) || 0,
    Number(b.deduction_amt) || 0, Number(b.market_veh_rent) || 0, Number(b.fuel_ltr) || 0,
    Number(b.fuel_amt) || 0, Number(b.driver_adv_amt) || 0, Number(b.received_amt) || 0,
    b.status || 'IN_TRANSIT', b.remarks || '', b.ewb_no || '', b.ewb_valid_upto || ''
  );

  res.status(201).json({ id: Number(info.lastInsertRowid), trip_no: tripNo });
});

router.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT is_locked FROM trips WHERE id = ?').get(id);
  if (existing?.is_locked) {
    return res.status(403).json({ error: 'Trip is locked. Unlock it first to edit.' });
  }
  const b = req.body;
  const tripKm = Number(b.trip_km) || Math.max(0, (Number(b.end_meter) || 0) - (Number(b.st_meter) || 0));

  db.prepare(`
    UPDATE trips SET
      trip_date = ?, veh_id = ?, driver_id = ?, party_id = ?, transporter_id = ?,
      origin = ?, destination = ?, lr_no = ?, inv_no = ?, st_meter = ?, end_meter = ?, trip_km = ?,
      freight_mode = ?, load_wt = ?, unload_wt = ?, rate = ?, freight_amt = ?, holding_amt = ?,
      shortage_amt = ?, deduction_amt = ?, market_veh_rent = ?, fuel_ltr = ?, fuel_amt = ?,
      driver_adv_amt = ?, received_amt = ?, status = ?, remarks = ?
    WHERE id = ?
  `).run(
    b.trip_date, Number(b.veh_id), b.driver_id ? Number(b.driver_id) : null,
    Number(b.party_id), b.transporter_id ? Number(b.transporter_id) : null,
    b.origin, b.destination, b.lr_no || '', b.inv_no || '',
    Number(b.st_meter) || 0, Number(b.end_meter) || 0, tripKm,
    b.freight_mode || 'FIXED', Number(b.load_wt) || 0, Number(b.unload_wt) || 0, Number(b.rate) || 0,
    Number(b.freight_amt) || 0, Number(b.holding_amt) || 0, Number(b.shortage_amt) || 0,
    Number(b.deduction_amt) || 0, Number(b.market_veh_rent) || 0, Number(b.fuel_ltr) || 0,
    Number(b.fuel_amt) || 0, Number(b.driver_adv_amt) || 0, Number(b.received_amt) || 0,
    b.status || 'COMPLETED', b.remarks || '', id
  );
  res.json({ ok: true });
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT is_locked FROM trips WHERE id = ?').get(id);
  if (existing?.is_locked) {
    return res.status(403).json({ error: 'Trip is locked. Unlock it first to delete.' });
  }
  db.prepare('DELETE FROM trips WHERE id = ?').run(id);
  res.json({ ok: true });
});

// Update Trip Status
router.patch('/:id/status', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT is_locked FROM trips WHERE id = ?').get(id);
  if (existing?.is_locked) {
    return res.status(403).json({ error: 'Trip is locked. Unlock it first to change status.' });
  }
  const { status } = req.body;
  const allowed = ['IN_TRANSIT', 'COMPLETED', 'BILLED', 'SETTLED'];
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }
  db.prepare('UPDATE trips SET status = ? WHERE id = ?').run(status, id);
  res.json({ ok: true });
});

// Toggle POD Received
router.patch('/:id/pod', (req, res) => {
  const id = Number(req.params.id);
  const { pod_received, pod_date } = req.body;
  db.prepare('UPDATE trips SET pod_received = ?, pod_date = ? WHERE id = ?')
    .run(pod_received ? 1 : 0, pod_received ? (pod_date || new Date().toISOString().slice(0, 10)) : null, id);
  res.json({ ok: true });
});

// Upload POD Receipt (image/PDF)
router.post('/:id/pod-upload', (req, res) => {
  const id = Number(req.params.id);
  const { filename, dataUrl } = req.body;
  if (!dataUrl || !dataUrl.includes(',')) {
    return res.status(400).json({ error: 'Invalid file data' });
  }
  const base64Data = dataUrl.split(',')[1];
  const ext = path.extname(filename || '.png').replace(/[^a-zA-Z0-9.]/g, '') || '.png';
  const savedName = `trip-${id}-${Date.now()}${ext}`;
  fs.writeFileSync(path.join(podsDir, savedName), Buffer.from(base64Data, 'base64'));

  const fileUrl = `/uploads/pods/${savedName}`;
  const today = new Date().toISOString().slice(0, 10);
  db.prepare('UPDATE trips SET pod_file = ?, pod_received = 1, pod_date = COALESCE(pod_date, ?) WHERE id = ?')
    .run(fileUrl, today, id);

  res.json({ ok: true, pod_file: fileUrl });
});

// Lock / Unlock Trip (with password check '1234' when unlocking)
router.patch('/:id/lock', (req, res) => {
  const id = Number(req.params.id);
  const { is_locked, password } = req.body;
  if (!is_locked && password !== '1234') {
    return res.status(403).json({ error: 'Invalid unlock password' });
  }
  db.prepare('UPDATE trips SET is_locked = ? WHERE id = ?').run(is_locked ? 1 : 0, id);
  res.json({ ok: true });
});

// Add Return Trip
router.post('/:id/return', (req, res) => {
  const tripId = Number(req.params.id);
  const b = req.body;
  const info = db.prepare(`
    INSERT INTO return_trips (
      trip_id, trip_date, origin, destination, party_id, lr_no,
      freight_mode, unload_wt, rate, freight_amt, holding_amt,
      shortage_amt, deduction_amt, received_amt, remarks
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    tripId, b.trip_date, b.origin, b.destination, Number(b.party_id), b.lr_no || '',
    b.freight_mode || 'FIXED', Number(b.unload_wt) || 0, Number(b.rate) || 0,
    Number(b.freight_amt) || 0, Number(b.holding_amt) || 0, Number(b.shortage_amt) || 0,
    Number(b.deduction_amt) || 0, Number(b.received_amt) || 0, b.remarks || ''
  );
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

// Add Multi-Drop / Additional Dealer LR
router.post('/:id/drops', (req, res) => {
  const tripId = Number(req.params.id);
  const b = req.body;
  const nextNo = db.prepare('SELECT COALESCE(MAX(drop_no), 1) + 1 AS n FROM trip_drops WHERE trip_id = ?').get(tripId).n;
  const loadWt = Number(b.load_wt) || 0;
  const rate = Number(b.rate) || 0;
  const freight = Number(b.freight_amt) || (loadWt * rate);

  const info = db.prepare(`
    INSERT INTO trip_drops (
      trip_id, drop_no, party_id, destination, lr_no, load_wt, unload_wt, rate,
      freight_amt, holding_amt, shortage_amt, deduction_amt, received_amt, pod_received, remarks
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    tripId, nextNo, Number(b.party_id), b.destination, b.lr_no || '',
    loadWt, Number(b.unload_wt) || loadWt, rate, freight,
    Number(b.holding_amt) || 0, Number(b.shortage_amt) || 0, Number(b.deduction_amt) || 0,
    Number(b.received_amt) || 0, b.pod_received ? 1 : 0, b.remarks || ''
  );
  res.status(201).json({ id: Number(info.lastInsertRowid), drop_no: nextNo });
});

router.delete('/:id/drops/:dropId', (req, res) => {
  db.prepare('DELETE FROM trip_drops WHERE id = ? AND trip_id = ?').run(Number(req.params.dropId), Number(req.params.id));
  res.json({ ok: true });
});

// Add Trip Expense
router.post('/:id/expenses', (req, res) => {
  const tripId = Number(req.params.id);
  const b = req.body;
  const trip = db.prepare('SELECT veh_id FROM trips WHERE id = ?').get(tripId);
  const info = db.prepare(`
    INSERT INTO trip_expenses (trip_id, exp_date, category_name, amount, pay_mode, veh_id, remark)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(tripId, b.exp_date, b.category_name, Number(b.amount) || 0, b.pay_mode || 'CASHBOOK', trip?.veh_id || null, b.remark || '');
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

// Standalone expenses list
router.get('/expenses/all', (req, res) => {
  const rows = db.prepare(`
    SELECT te.*, t.trip_no, v.veh_no
    FROM trip_expenses te
    LEFT JOIN trips t ON t.id = te.trip_id
    LEFT JOIN vehicles v ON v.id = te.veh_id
    ORDER BY te.exp_date DESC, te.id DESC
  `).all();
  res.json(rows);
});

export default router;
