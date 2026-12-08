import { Router } from 'express';
import { db } from '../db.js';
import {
  getUlipConfig,
  fetchVahan,
  fetchSarathi,
  fetchFastagTolls,
  fetchChallans,
  fetchEwayBill,
  updateEwayBillPartB
} from '../services/ulipService.js';

const router = Router();

// Get / Save ULIP Configuration
router.get('/config', (req, res) => {
  const cfg = getUlipConfig();
  res.json({ ...cfg, password: cfg.password ? '••••••••' : '' });
});

router.post('/config', (req, res) => {
  const { mode, base_url, username, password } = req.body;
  const current = getUlipConfig();
  const nextPwd = password && !password.includes('•') ? password : current.password;
  db.prepare(`
    UPDATE ulip_config SET mode = ?, base_url = ?, username = ?, password = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 1
  `).run(mode || 'SANDBOX', base_url || current.base_url, username ?? current.username, nextPwd);
  res.json({ ok: true });
});

// 1. Vahan Vehicle Sync -> Auto-upsert vehicle_documents
router.post('/vahan/sync', async (req, res) => {
  try {
    const { veh_id } = req.body;
    const veh = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(Number(veh_id));
    if (!veh) return res.status(404).json({ error: 'Vehicle not found' });

    const result = await fetchVahan(veh.veh_no);
    let synced = 0;
    if (result.documents) {
      const del = db.prepare('DELETE FROM vehicle_documents WHERE veh_id = ? AND doc_type = ?');
      const ins = db.prepare('INSERT INTO vehicle_documents (veh_id, doc_type, doc_no, issue_date, expire_date, amount, remark) VALUES (?, ?, ?, ?, ?, ?, ?)');
      const today = new Date().toISOString().slice(0, 10);
      for (const doc of result.documents) {
        del.run(veh.id, doc.doc_type);
        ins.run(veh.id, doc.doc_type, doc.doc_no, today, doc.expire_date, 0, doc.remark);
        synced++;
      }
    }
    res.json({ ...result, synced_docs: synced });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// 2. Sarathi Driver DL Verification
router.post('/sarathi/verify', async (req, res) => {
  try {
    const { driver_id, dob } = req.body;
    const drv = db.prepare('SELECT * FROM drivers WHERE id = ?').get(Number(driver_id));
    if (!drv) return res.status(404).json({ error: 'Driver not found' });

    const result = await fetchSarathi(drv.license_no || 'DL-PENDING', dob || '1990-01-01');
    db.prepare('UPDATE drivers SET dl_verified = 1, dl_valid_upto = ? WHERE id = ?')
      .run(result.dl_valid_upto || '2030-12-31', drv.id);
    res.json({ ...result, driver_name: drv.name });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// 3. FASTag Toll Sync -> Auto-post FASTAG expenses to trip_expenses
router.post('/fastag/sync', async (req, res) => {
  try {
    const { trip_id } = req.body;
    const trip = db.prepare(`
      SELECT t.*, v.veh_no, v.ownership
      FROM trips t JOIN vehicles v ON v.id = t.veh_id
      WHERE t.id = ?
    `).get(Number(trip_id));
    if (!trip) return res.status(404).json({ error: 'Trip not found' });

    const result = await fetchFastagTolls(trip.veh_no, trip.trip_date, trip.trip_date);
    let added = 0;
    const existsStmt = db.prepare("SELECT id FROM trip_expenses WHERE trip_id = ? AND category_name = 'FASTAG' AND remark LIKE ?");
    const insExp = db.prepare("INSERT INTO trip_expenses (trip_id, exp_date, category_name, amount, pay_mode, veh_id, remark) VALUES (?, ?, 'FASTAG', ?, 'FASTAG A/C', ?, ?)");

    for (const t of result.tolls || []) {
      const marker = `%[${t.txn_id}]%`;
      if (!existsStmt.get(trip.id, marker)) {
        insExp.run(trip.id, t.txn_date, t.amount, trip.veh_id, `${t.plaza} [${t.txn_id}]`);
        added++;
      }
    }
    res.json({ ...result, added_expenses: added });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// 4. e-Challan List, Sync & Recover in Driver Khata
router.get('/challans', (req, res) => {
  const rows = db.prepare(`
    SELECT c.*, v.veh_no, v.ownership, t.trip_no
    FROM ulip_challans c
    JOIN vehicles v ON v.id = c.veh_id
    LEFT JOIN trips t ON t.id = c.trip_id
    ORDER BY c.challan_date DESC, c.id DESC
  `).all();
  res.json(rows);
});

router.post('/challan/sync', async (req, res) => {
  try {
    const { veh_id } = req.body;
    const veh = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(Number(veh_id));
    if (!veh) return res.status(404).json({ error: 'Vehicle not found' });

    const result = await fetchChallans(veh.veh_no);
    let added = 0;
    const ins = db.prepare('INSERT OR IGNORE INTO ulip_challans (veh_id, challan_no, challan_date, amount, offence, location, status) VALUES (?, ?, ?, ?, ?, ?, ?)');
    for (const ch of result.challans || []) {
      const info = ins.run(veh.id, ch.challan_no, ch.challan_date, ch.amount, ch.offence, ch.location, ch.status || 'PENDING');
      if (info.changes) added++;
    }
    res.json({ ...result, added });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.patch('/challans/:id', (req, res) => {
  const id = Number(req.params.id);
  const { status, driver_id } = req.body;
  const ch = db.prepare('SELECT * FROM ulip_challans WHERE id = ?').get(id);
  if (!ch) return res.status(404).json({ error: 'Challan not found' });

  db.prepare('UPDATE ulip_challans SET status = ? WHERE id = ?').run(status, id);

  if (status === 'RECOVERED' && driver_id) {
    db.prepare(`
      INSERT INTO driver_advances (trip_id, adv_date, driver_id, mode, from_account, debit_amt, credit_amt, remark)
      VALUES (?, ?, ?, 'CHALLAN EXP', 'CASHBOOK', ?, 0, ?)
    `).run(ch.trip_id || null, ch.challan_date, Number(driver_id), ch.amount, `e-Challan Recovery: ${ch.challan_no} (${ch.offence})`);
  }
  res.json({ ok: true });
});

// 5. E-Way Bill Lookup & Part-B Update
router.post('/ewaybill/fetch', async (req, res) => {
  try {
    const { ewb_no } = req.body;
    if (!ewb_no) return res.status(400).json({ error: 'E-Way Bill number is required' });
    const result = await fetchEwayBill(ewb_no);

    // Match local party & vehicle IDs if present
    const party = db.prepare('SELECT id FROM parties WHERE LOWER(name) LIKE ? LIMIT 1').get(`%${(result.party_name || '').toLowerCase().split(' ')[0]}%`);
    const vehicle = db.prepare('SELECT id FROM vehicles WHERE veh_no = ? LIMIT 1').get(result.veh_no || '');

    res.json({ ...result, matched_party_id: party?.id || null, matched_veh_id: vehicle?.id || null });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/ewaybill/partb', async (req, res) => {
  try {
    const { ewb_no, new_veh_no, reason } = req.body;
    const result = await updateEwayBillPartB(ewb_no, new_veh_no, reason);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
