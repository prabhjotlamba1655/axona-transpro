import { Router } from 'express';
import { db } from '../db.js';

const router = Router();

router.get('/all', (req, res) => {
  res.json({
    vehicles: db.prepare(`
      SELECT v.*, t.name AS transporter_name
      FROM vehicles v LEFT JOIN transporters t ON t.id = v.transporter_id
      ORDER BY v.ownership, v.veh_no
    `).all(),
    drivers: db.prepare('SELECT * FROM drivers ORDER BY name').all(),
    parties: db.prepare('SELECT * FROM parties ORDER BY name').all(),
    transporters: db.prepare('SELECT * FROM transporters ORDER BY name').all(),
    expense_categories: db.prepare('SELECT * FROM expense_categories ORDER BY name').all(),
    pay_modes: db.prepare('SELECT * FROM pay_modes ORDER BY name').all()
  });
});

router.post('/vehicles', (req, res) => {
  const b = req.body;
  const info = db.prepare(`
    INSERT INTO vehicles (veh_no, veh_type, ownership, transporter_id, capacity_tons, current_km)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(b.veh_no.toUpperCase(), b.veh_type, b.ownership || 'OWN', b.transporter_id ? Number(b.transporter_id) : null, Number(b.capacity_tons) || 0, Number(b.current_km) || 0);
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.post('/drivers', (req, res) => {
  const b = req.body;
  const info = db.prepare(`
    INSERT INTO drivers (name, contact, license_no, open_bal, dr_cr, fixed_allowance)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(b.name, b.contact || '', b.license_no || '', Number(b.open_bal) || 0, b.dr_cr || 'DR', Number(b.fixed_allowance) || 0);
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.post('/parties', (req, res) => {
  const b = req.body;
  const info = db.prepare(`
    INSERT INTO parties (name, contact, gstin, city, open_bal, dr_cr, credit_days)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(b.name, b.contact || '', b.gstin || '', b.city || '', Number(b.open_bal) || 0, b.dr_cr || 'DR', Number(b.credit_days) || 30);
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.post('/transporters', (req, res) => {
  const b = req.body;
  const info = db.prepare(`
    INSERT INTO transporters (name, contact, gstin, open_bal, dr_cr)
    VALUES (?, ?, ?, ?, ?)
  `).run(b.name, b.contact || '', b.gstin || '', Number(b.open_bal) || 0, b.dr_cr || 'CR');
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

export default router;
