import { Router } from 'express';
import { db } from '../db.js';

const router = Router();

// Sale Book (GSTR-1 / Billing Register)
router.get('/', (req, res) => {
  const rows = db.prepare(`
    SELECT i.*, p.name AS party_name, p.gstin AS party_gstin, p.city AS party_city
    FROM invoices i
    JOIN parties p ON p.id = i.party_id
    ORDER BY i.inv_date DESC, i.id DESC
  `).all().map(r => {
    const tripIds = JSON.parse(r.trip_ids_json || '[]');
    return { ...r, trip_ids: tripIds, trip_count: tripIds.length };
  });
  res.json(rows);
});

// Get full details of a consolidated invoice (including its trips)
router.get('/:id', (req, res) => {
  const inv = db.prepare(`
    SELECT i.*, p.name AS party_name, p.gstin AS party_gstin, p.city AS party_city, p.contact AS party_contact
    FROM invoices i
    JOIN parties p ON p.id = i.party_id
    WHERE i.id = ?
  `).get(Number(req.params.id));
  if (!inv) return res.status(404).json({ error: 'Invoice not found' });

  const tripIds = JSON.parse(inv.trip_ids_json || '[]');
  let trips = [];
  if (tripIds.length) {
    const placeholders = tripIds.map(() => '?').join(',');
    trips = db.prepare(`
      SELECT t.*, v.veh_no, v.veh_type
      FROM trips t
      JOIN vehicles v ON v.id = t.veh_id
      WHERE t.id IN (${placeholders})
      ORDER BY t.trip_date ASC
    `).all(...tripIds);
  }
  res.json({ invoice: inv, trips });
});

// Create Consolidated Multi-Trip Invoice
router.post('/', (req, res) => {
  const { inv_no, inv_date, party_id, tax_type = 'CGST_SGST', gst_rate = 5, trip_ids = [] } = req.body;
  if (!trip_ids.length) return res.status(400).json({ error: 'Select at least one trip to bill' });

  const placeholders = trip_ids.map(() => '?').join(',');
  const trips = db.prepare(`SELECT * FROM trips WHERE id IN (${placeholders})`).all(...trip_ids);
  if (!trips.length) return res.status(400).json({ error: 'No matching trips found' });

  const taxable_value = trips.reduce(
    (s, t) => s + Math.max(0, t.freight_amt + t.holding_amt - t.shortage_amt - t.deduction_amt),
    0
  );
  const tax_amt = Math.round((taxable_value * Number(gst_rate)) / 100);
  const grand_total = taxable_value + tax_amt;
  const finalInvNo = inv_no || `INV-${Date.now().toString().slice(-5)}/26-27`;

  const info = db.prepare(`
    INSERT INTO invoices (inv_no, inv_date, party_id, tax_type, gst_rate, taxable_value, tax_amt, grand_total, trip_ids_json, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'ISSUED')
  `).run(finalInvNo, inv_date, Number(party_id), tax_type, Number(gst_rate), taxable_value, tax_amt, grand_total, JSON.stringify(trip_ids));

  // Mark included trips with the invoice number and BILLED status (if not already SETTLED)
  db.prepare(`
    UPDATE trips
    SET inv_no = ?, status = CASE WHEN status = 'SETTLED' THEN 'SETTLED' ELSE 'BILLED' END
    WHERE id IN (${placeholders})
  `).run(finalInvNo, ...trip_ids);

  res.status(201).json({ id: Number(info.lastInsertRowid), inv_no: finalInvNo, taxable_value, tax_amt, grand_total });
});

router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM invoices WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

export default router;
