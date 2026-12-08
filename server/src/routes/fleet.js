import { Router } from 'express';
import { db } from '../db.js';

const router = Router();

// Vehicle Documents with expiry status
router.get('/documents', (req, res) => {
  const rows = db.prepare(`
    SELECT
      vd.*, v.veh_no,
      CAST(julianday(vd.expire_date) - julianday('now') AS INTEGER) AS days_left
    FROM vehicle_documents vd
    JOIN vehicles v ON v.id = vd.veh_id
    ORDER BY vd.expire_date ASC
  `).all();
  res.json(rows);
});

router.post('/documents', (req, res) => {
  const b = req.body;
  const info = db.prepare(`
    INSERT INTO vehicle_documents (veh_id, doc_type, doc_no, issue_date, expire_date, amount, remark)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(Number(b.veh_id), b.doc_type, b.doc_no || '', b.issue_date || '', b.expire_date, Number(b.amount) || 0, b.remark || '');
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.delete('/documents/:id', (req, res) => {
  db.prepare('DELETE FROM vehicle_documents WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// Maintenance Records
router.get('/maintenance', (req, res) => {
  const rows = db.prepare(`
    SELECT m.*, v.veh_no
    FROM maintenance m
    JOIN vehicles v ON v.id = m.veh_id
    ORDER BY m.maint_date DESC, m.id DESC
  `).all();
  res.json(rows);
});

router.post('/maintenance', (req, res) => {
  const b = req.body;
  const info = db.prepare(`
    INSERT INTO maintenance (maint_date, mode, bill_no, vendor_name, job_work, veh_id, bill_amt, paid_amt, description)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    b.maint_date, b.mode || 'BILL', b.bill_no || '', b.vendor_name || '',
    b.job_work, Number(b.veh_id), Number(b.bill_amt) || 0, Number(b.paid_amt) || 0, b.description || ''
  );
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.delete('/maintenance/:id', (req, res) => {
  db.prepare('DELETE FROM maintenance WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// Tyre Stock (Inward, Outward & Live Balance)
router.get('/tyres', (req, res) => {
  const transactions = db.prepare(`
    SELECT ts.*, v.veh_no,
      CASE WHEN ts.tx_type = 'OUTWARD' AND ts.end_km > ts.st_km THEN (ts.end_km - ts.st_km) ELSE 0 END AS run_km
    FROM tyre_stock ts
    LEFT JOIN vehicles v ON v.id = ts.veh_id
    ORDER BY ts.tx_date DESC, ts.id DESC
  `).all();

  const summary = db.prepare(`
    SELECT
      tyre_no,
      SUM(CASE WHEN tx_type = 'INWARD' THEN qty ELSE 0 END) AS qty_in,
      SUM(CASE WHEN tx_type = 'OUTWARD' THEN qty ELSE 0 END) AS qty_out,
      SUM(CASE WHEN tx_type = 'INWARD' THEN qty ELSE -qty END) AS balance
    FROM tyre_stock
    GROUP BY tyre_no
  `).all();

  res.json({ transactions, summary });
});

router.post('/tyres', (req, res) => {
  const b = req.body;
  const info = db.prepare(`
    INSERT INTO tyre_stock (tx_date, tx_type, tyre_no, qty, veh_id, st_km, end_km, old_tyre_no, unit_cost, remark)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    b.tx_date, b.tx_type, b.tyre_no, Number(b.qty) || 1,
    b.veh_id ? Number(b.veh_id) : null, Number(b.st_km) || 0, Number(b.end_km) || 0,
    b.old_tyre_no || '', Number(b.unit_cost) || 0, b.remark || ''
  );
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

// General Consumables Stock (DEF/AdBlue, Engine Oil, Spare Parts, Tarpaulins)
router.get('/stock', (req, res) => {
  const transactions = db.prepare(`
    SELECT gs.*, v.veh_no
    FROM general_stock gs
    LEFT JOIN vehicles v ON v.id = gs.veh_id
    ORDER BY gs.tx_date DESC, gs.id DESC
  `).all();

  const summary = db.prepare(`
    SELECT
      item_name,
      MAX(unit) AS unit,
      SUM(CASE WHEN tx_type = 'INWARD' THEN qty ELSE 0 END) AS qty_in,
      SUM(CASE WHEN tx_type = 'OUTWARD' THEN qty ELSE 0 END) AS qty_out,
      SUM(CASE WHEN tx_type = 'INWARD' THEN qty ELSE -qty END) AS balance
    FROM general_stock
    GROUP BY item_name
    ORDER BY item_name
  `).all();

  res.json({ transactions, summary });
});

router.post('/stock', (req, res) => {
  const b = req.body;
  const info = db.prepare(`
    INSERT INTO general_stock (tx_date, tx_type, item_name, qty, unit, veh_id, unit_cost, remark)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    b.tx_date, b.tx_type, b.item_name, Number(b.qty) || 1,
    b.unit || 'PCS', b.veh_id ? Number(b.veh_id) : null,
    Number(b.unit_cost) || 0, b.remark || ''
  );
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

export default router;
