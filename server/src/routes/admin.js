import { Router } from 'express';
import { db, dbPath } from '../db.js';

const router = Router();

// Role-based login
router.post('/login', (req, res) => {
  const { username, password } = req.body;
  const user = db.prepare('SELECT id, username, role, full_name FROM users WHERE username = ? AND password = ?').get(username, password);
  if (!user) return res.status(401).json({ error: 'Invalid username or password' });
  res.json(user);
});

router.get('/users', (req, res) => {
  res.json(db.prepare('SELECT id, username, role, full_name FROM users ORDER BY id').all());
});

// 1-Click SQLite Database Backup download
router.get('/backup', (req, res) => {
  const filename = `transsoft-backup-${new Date().toISOString().slice(0, 10)}.db`;
  res.download(dbPath, filename);
});

// Bulk CSV/JSON Import for Master Lists (vehicles, parties, drivers)
router.post('/import', (req, res) => {
  const { entity, rows } = req.body;
  if (!Array.isArray(rows) || !rows.length) {
    return res.status(400).json({ error: 'No rows provided' });
  }

  let inserted = 0;
  if (entity === 'vehicles') {
    const stmt = db.prepare('INSERT OR IGNORE INTO vehicles (veh_no, veh_type, ownership, capacity_tons, current_km) VALUES (?, ?, ?, ?, ?)');
    for (const r of rows) {
      if (!r.veh_no) continue;
      const info = stmt.run(String(r.veh_no).toUpperCase().trim(), r.veh_type || '32FT Container', r.ownership === 'MARKET' ? 'MARKET' : 'OWN', Number(r.capacity_tons) || 0, Number(r.current_km) || 0);
      if (info.changes) inserted++;
    }
  } else if (entity === 'parties') {
    const stmt = db.prepare('INSERT OR IGNORE INTO parties (name, contact, gstin, city, credit_days) VALUES (?, ?, ?, ?, ?)');
    for (const r of rows) {
      if (!r.name) continue;
      const info = stmt.run(String(r.name).trim(), r.contact || '', r.gstin || '', r.city || '', Number(r.credit_days) || 30);
      if (info.changes) inserted++;
    }
  } else if (entity === 'drivers') {
    const stmt = db.prepare('INSERT INTO drivers (name, contact, license_no, fixed_allowance) VALUES (?, ?, ?, ?)');
    for (const r of rows) {
      if (!r.name) continue;
      const info = stmt.run(String(r.name).trim(), r.contact || '', r.license_no || '', Number(r.fixed_allowance) || 3500);
      if (info.changes) inserted++;
    }
  } else {
    return res.status(400).json({ error: 'Unsupported entity type' });
  }

  res.json({ inserted, total: rows.length });
});

export default router;
