import { Router } from 'express';
import { db } from '../db.js';

const router = Router();

// Driver Advance & Settlement Khata (DriverADV)
router.get('/ledger', (req, res) => {
  const drivers = db.prepare("SELECT * FROM drivers WHERE name != 'Market Driver' ORDER BY name").all();
  const txns = db.prepare(`
    SELECT da.*, d.name AS driver_name, t.trip_no
    FROM driver_advances da
    JOIN drivers d ON d.id = da.driver_id
    LEFT JOIN trips t ON t.id = da.trip_id
    ORDER BY da.adv_date DESC, da.id DESC
  `).all();

  const summaryMap = new Map(drivers.map(d => [d.id, {
    driver_id: d.id,
    name: d.name,
    contact: d.contact,
    license_no: d.license_no,
    fixed_allowance: d.fixed_allowance,
    total_given: d.dr_cr === 'DR' ? d.open_bal : 0,
    total_settled: d.dr_cr === 'CR' ? d.open_bal : 0,
    fuel_ltr: 0
  }]));

  for (const tx of txns) {
    const d = summaryMap.get(tx.driver_id);
    if (!d) continue;
    d.total_given += tx.debit_amt;
    d.total_settled += tx.credit_amt;
    d.fuel_ltr += tx.fuel_ltr || 0;
  }

  const summary = Array.from(summaryMap.values()).map(d => {
    const net = d.total_given - d.total_settled;
    return {
      ...d,
      balance: Math.abs(net),
      balance_type: net > 0 ? 'RECOVERABLE (DR)' : net < 0 ? 'PAYABLE (CR)' : 'SETTLED'
    };
  });

  res.json({ summary, transactions: txns });
});

router.post('/advances', (req, res) => {
  const b = req.body;
  const info = db.prepare(`
    INSERT INTO driver_advances (trip_id, adv_date, driver_id, mode, from_account, debit_amt, credit_amt, fuel_ltr, remark)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    b.trip_id ? Number(b.trip_id) : null,
    b.adv_date,
    Number(b.driver_id),
    b.mode || 'CASHBOOK',
    b.from_account || 'CASHBOOK',
    Number(b.debit_amt) || 0,
    Number(b.credit_amt) || 0,
    Number(b.fuel_ltr) || 0,
    b.remark || ''
  );
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.delete('/advances/:id', (req, res) => {
  db.prepare('DELETE FROM driver_advances WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

export default router;
