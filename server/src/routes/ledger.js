import { Router } from 'express';
import { db } from '../db.js';

const router = Router();

// Entrybook vouchers with running balance
router.get('/entrybook', (req, res) => {
  const rows = db.prepare(`
    SELECT e.*, t.trip_no
    FROM entrybook e
    LEFT JOIN trips t ON t.id = e.trip_id
    ORDER BY e.entry_date ASC, e.id ASC
  `).all();

  let running = 0;
  const withBal = rows.map(r => {
    running += r.amount;
    return { ...r, running_total: running };
  }).reverse();

  res.json(withBal);
});

router.post('/entrybook', (req, res) => {
  const b = req.body;
  const vch = b.voucher_no || `VCH-${Date.now().toString().slice(-4)}`;
  const info = db.prepare(`
    INSERT INTO entrybook (voucher_no, entry_date, debit_account, credit_account, amount, trip_id, pay_mode, remark, is_auto)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)
  `).run(
    vch, b.entry_date, b.debit_account, b.credit_account,
    Number(b.amount) || 0, b.trip_id ? Number(b.trip_id) : null,
    b.pay_mode || 'CASHBOOK', b.remark || ''
  );

  // If linked to a trip & payment received from party, optionally update trip received_amt
  if (b.trip_id && b.update_trip_received) {
    db.prepare('UPDATE trips SET received_amt = received_amt + ? WHERE id = ?').run(Number(b.amount) || 0, Number(b.trip_id));
  }

  res.status(201).json({ id: Number(info.lastInsertRowid), voucher_no: vch });
});

router.delete('/entrybook/:id', (req, res) => {
  db.prepare('DELETE FROM entrybook WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// Consolidated Ledger Accounts (General + Parties + Drivers + Transporters)
router.get('/accounts', (req, res) => {
  const baseLedgers = db.prepare('SELECT id, name, category, open_bal, dr_cr FROM ledger_accounts').all();
  const partyLedgers = db.prepare("SELECT id, name, 'PARTY' AS category, open_bal, dr_cr FROM parties").all();
  const driverLedgers = db.prepare("SELECT id, name, 'DRIVER' AS category, open_bal, dr_cr FROM drivers WHERE name != 'Market Driver'").all();
  const transLedgers = db.prepare("SELECT id, name, 'CREDITOR' AS category, open_bal, dr_cr FROM transporters").all();

  const allAccounts = [...baseLedgers, ...partyLedgers, ...driverLedgers, ...transLedgers];
  const entries = db.prepare('SELECT debit_account, credit_account, amount FROM entrybook').all();

  const drMap = new Map();
  const crMap = new Map();
  const countMap = new Map();

  for (const e of entries) {
    drMap.set(e.debit_account, (drMap.get(e.debit_account) || 0) + e.amount);
    crMap.set(e.credit_account, (crMap.get(e.credit_account) || 0) + e.amount);
    countMap.set(e.debit_account, (countMap.get(e.debit_account) || 0) + 1);
    countMap.set(e.credit_account, (countMap.get(e.credit_account) || 0) + 1);
  }

  const result = allAccounts.map(acc => {
    const openDr = acc.dr_cr === 'DR' ? acc.open_bal : 0;
    const openCr = acc.dr_cr === 'CR' ? acc.open_bal : 0;
    const totalDr = openDr + (drMap.get(acc.name) || 0);
    const totalCr = openCr + (crMap.get(acc.name) || 0);
    const diff = totalDr - totalCr;
    return {
      name: acc.name,
      category: acc.category,
      open_bal: acc.open_bal,
      open_type: acc.dr_cr,
      debit_amt: drMap.get(acc.name) || 0,
      credit_amt: crMap.get(acc.name) || 0,
      closing_bal: Math.abs(diff),
      closing_type: diff > 0 ? 'DR' : diff < 0 ? 'CR' : 'NILL',
      entry_count: countMap.get(acc.name) || 0
    };
  });

  res.json(result);
});

export default router;
