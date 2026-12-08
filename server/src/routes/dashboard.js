import { Router } from 'express';
import { db } from '../db.js';

const router = Router();

router.get('/', (req, res) => {
  const tripStats = db.prepare(`
    SELECT
      COUNT(*) AS total_trips,
      SUM(CASE WHEN status = 'IN_TRANSIT' THEN 1 ELSE 0 END) AS active_trips,
      COALESCE(SUM(trip_km), 0) AS total_km,
      COALESCE(SUM(freight_amt + holding_amt - shortage_amt - deduction_amt), 0) AS outbound_rev,
      COALESCE(SUM(received_amt), 0) AS outbound_rec,
      COALESCE(SUM(fuel_amt + market_veh_rent), 0) AS direct_fuel_rent
    FROM trips
  `).get();

  const retStats = db.prepare(`
    SELECT
      COALESCE(SUM(freight_amt + holding_amt - shortage_amt - deduction_amt), 0) AS ret_rev,
      COALESCE(SUM(received_amt), 0) AS ret_rec
    FROM return_trips
  `).get();

  const expTotal = db.prepare('SELECT COALESCE(SUM(amount), 0) AS total FROM trip_expenses').get().total;
  const maintTotal = db.prepare('SELECT COALESCE(SUM(bill_amt), 0) AS total FROM maintenance').get().total;

  const totalRevenue = tripStats.outbound_rev + retStats.ret_rev;
  const totalReceived = tripStats.outbound_rec + retStats.ret_rec;
  const pendingReceivables = Math.max(0, totalRevenue - totalReceived);
  const netProfit = totalRevenue - (tripStats.direct_fuel_rent + expTotal + maintTotal);

  const fleetCounts = db.prepare(`
    SELECT
      COUNT(*) AS total_vehicles,
      SUM(CASE WHEN ownership = 'OWN' THEN 1 ELSE 0 END) AS own_vehicles,
      SUM(CASE WHEN ownership = 'MARKET' THEN 1 ELSE 0 END) AS market_vehicles
    FROM vehicles
  `).get();

  // Document expiry alerts (within 30 days or already expired)
  const docAlerts = db.prepare(`
    SELECT
      vd.*, v.veh_no,
      CAST(julianday(vd.expire_date) - julianday('now') AS INTEGER) AS days_left
    FROM vehicle_documents vd
    JOIN vehicles v ON v.id = vd.veh_id
    WHERE julianday(vd.expire_date) - julianday('now') <= 30
    ORDER BY vd.expire_date ASC
    LIMIT 8
  `).all();

  const recentTrips = db.prepare(`
    SELECT
      t.id, t.trip_no, t.trip_date, t.origin, t.destination, t.status,
      t.freight_amt, t.holding_amt, t.shortage_amt, t.deduction_amt,
      t.fuel_amt, t.market_veh_rent, t.received_amt,
      v.veh_no, v.ownership, p.name AS party_name,
      COALESCE((SELECT SUM(amount) FROM trip_expenses WHERE trip_id = t.id), 0) AS trip_exp,
      COALESCE((SELECT SUM(freight_amt + holding_amt - shortage_amt - deduction_amt) FROM return_trips WHERE trip_id = t.id), 0) AS ret_rev
    FROM trips t
    JOIN vehicles v ON v.id = t.veh_id
    JOIN parties p ON p.id = t.party_id
    ORDER BY t.trip_date DESC, t.id DESC
    LIMIT 6
  `).all().map(r => {
    const rev = (r.freight_amt + r.holding_amt - r.shortage_amt - r.deduction_amt) + r.ret_rev;
    const cost = r.fuel_amt + r.market_veh_rent + r.trip_exp;
    return { ...r, net_revenue: rev, net_profit: rev - cost };
  });

  // Top 5 routes by profit
  const topRoutes = db.prepare(`
    SELECT
      (t.origin || ' → ' || t.destination) AS route,
      COUNT(*) AS trips,
      SUM(t.freight_amt + t.holding_amt - t.shortage_amt - t.deduction_amt) AS revenue,
      SUM(t.fuel_amt + t.market_veh_rent + COALESCE((SELECT SUM(amount) FROM trip_expenses WHERE trip_id = t.id), 0)) AS cost
    FROM trips t
    GROUP BY t.origin, t.destination
    ORDER BY (revenue - cost) DESC
    LIMIT 5
  `).all().map(r => ({ ...r, profit: r.revenue - r.cost }));

  // Unified Smart Alerts Feed
  const smartAlerts = [];

  // 1. Vehicle Docs
  for (const d of docAlerts) {
    smartAlerts.push({
      category: 'Vehicle Doc',
      severity: d.days_left < 0 ? 'CRITICAL' : 'WARNING',
      title: `${d.veh_no} — ${d.doc_type} (${d.doc_no || '—'})`,
      detail: d.days_left < 0 ? `Expired ${Math.abs(d.days_left)}d ago (${d.expire_date})` : `Expiring in ${d.days_left}d (${d.expire_date})`,
      target: 'fleet'
    });
  }

  // 2. Pending e-Challans
  const pendingChallans = db.prepare(`
    SELECT c.*, v.veh_no FROM ulip_challans c JOIN vehicles v ON v.id = c.veh_id WHERE c.status = 'PENDING'
  `).all();
  for (const ch of pendingChallans) {
    smartAlerts.push({
      category: 'e-Challan',
      severity: 'CRITICAL',
      title: `${ch.veh_no} — ${ch.challan_no} (₹${ch.amount})`,
      detail: `${ch.offence} • ${ch.location}`,
      target: 'ulip'
    });
  }

  // 3. POD Pending > 7 days on COMPLETED trips
  const pendingPods = db.prepare(`
    SELECT t.trip_no, t.trip_date, v.veh_no, p.name AS party_name,
      CAST(julianday('now') - julianday(t.trip_date) AS INTEGER) AS age_days
    FROM trips t
    JOIN vehicles v ON v.id = t.veh_id
    JOIN parties p ON p.id = t.party_id
    WHERE t.status = 'COMPLETED' AND COALESCE(t.pod_received, 0) = 0
      AND (julianday('now') - julianday(t.trip_date)) >= 7
  `).all();
  for (const pod of pendingPods) {
    smartAlerts.push({
      category: 'POD Pending',
      severity: 'WARNING',
      title: `${pod.trip_no} (${pod.veh_no}) — POD Not Received`,
      detail: `${pod.party_name} • ${pod.age_days} days since dispatch`,
      target: 'trips'
    });
  }

  // 4. Overdue Client Receivables (past credit_days)
  const overdueClients = db.prepare(`
    SELECT p.name, p.credit_days,
      SUM(MAX(0, (t.freight_amt + t.holding_amt - t.shortage_amt - t.deduction_amt) - t.received_amt)) AS pending_amt,
      MAX(CAST(julianday('now') - julianday(t.trip_date) AS INTEGER)) AS max_age
    FROM trips t
    JOIN parties p ON p.id = t.party_id
    GROUP BY p.id
    HAVING pending_amt > 0 AND max_age > COALESCE(p.credit_days, 30)
  `).all();
  for (const oc of overdueClients) {
    smartAlerts.push({
      category: 'Overdue Bill',
      severity: 'CRITICAL',
      title: `${oc.name} — Overdue Receivable`,
      detail: `Oldest unpaid trip is ${oc.max_age}d old (Credit limit: ${oc.credit_days}d)`,
      target: 'pnl'
    });
  }

  // 5. Driver DL Expiry (<= 30 days)
  const dlAlerts = db.prepare(`
    SELECT name, license_no, dl_valid_upto,
      CAST(julianday(dl_valid_upto) - julianday('now') AS INTEGER) AS days_left
    FROM drivers
    WHERE dl_valid_upto IS NOT NULL AND dl_valid_upto != ''
      AND (julianday(dl_valid_upto) - julianday('now')) <= 30
  `).all();
  for (const dl of dlAlerts) {
    smartAlerts.push({
      category: 'Driver DL',
      severity: dl.days_left < 0 ? 'CRITICAL' : 'WARNING',
      title: `${dl.name} — DL ${dl.license_no}`,
      detail: dl.days_left < 0 ? `Expired ${Math.abs(dl.days_left)}d ago` : `Expiring in ${dl.days_left}d`,
      target: 'ulip'
    });
  }

  // 6. E-Way Bill Expiry on IN_TRANSIT trips (within 24h or expired)
  const ewbAlerts = db.prepare(`
    SELECT trip_no, ewb_no, ewb_valid_upto
    FROM trips
    WHERE status = 'IN_TRANSIT' AND ewb_valid_upto IS NOT NULL AND ewb_valid_upto != ''
      AND (julianday(substr(ewb_valid_upto, 1, 10)) - julianday('now')) <= 1
  `).all();
  for (const ew of ewbAlerts) {
    smartAlerts.push({
      category: 'E-Way Bill',
      severity: 'CRITICAL',
      title: `${ew.trip_no} — EWB ${ew.ewb_no}`,
      detail: `Valid upto ${ew.ewb_valid_upto} — extend immediately`,
      target: 'ulip'
    });
  }

  // 7. Low Fuel Efficiency (< 2.5 KM/L) or Loss-making trips
  const tripRisk = db.prepare(`
    SELECT t.trip_no, v.veh_no, t.trip_km, t.fuel_ltr,
      (t.freight_amt + t.holding_amt - t.shortage_amt - t.deduction_amt)
      - (t.fuel_amt + t.market_veh_rent + COALESCE((SELECT SUM(amount) FROM trip_expenses WHERE trip_id = t.id), 0)) AS profit
    FROM trips t
    JOIN vehicles v ON v.id = t.veh_id
  `).all();
  for (const tr of tripRisk) {
    const avg = tr.fuel_ltr > 0 ? tr.trip_km / tr.fuel_ltr : 0;
    if (tr.profit < 0) {
      smartAlerts.push({
        category: 'Loss Trip',
        severity: 'CRITICAL',
        title: `${tr.trip_no} (${tr.veh_no}) — Negative Profit`,
        detail: `Net loss of ₹${Math.abs(Math.round(tr.profit))}`,
        target: 'pnl'
      });
    } else if (tr.fuel_ltr > 0 && avg > 0 && avg < 2.5) {
      smartAlerts.push({
        category: 'Low Mileage',
        severity: 'WARNING',
        title: `${tr.trip_no} (${tr.veh_no}) — Low Fuel Avg`,
        detail: `${avg.toFixed(2)} KM/L (${tr.trip_km} KM / ${tr.fuel_ltr} L)`,
        target: 'pnl'
      });
    }
  }

  // 8. Low Tyre / Consumables Stock (balance <= 4)
  const lowTyres = db.prepare(`
    SELECT tyre_no AS name, SUM(CASE WHEN tx_type = 'INWARD' THEN qty ELSE -qty END) AS bal
    FROM tyre_stock GROUP BY tyre_no HAVING bal <= 4
  `).all();
  for (const lt of lowTyres) {
    smartAlerts.push({
      category: 'Low Stock',
      severity: 'INFO',
      title: `Tyre: ${lt.name}`,
      detail: `Only ${lt.bal} unit(s) left in stock`,
      target: 'fleet'
    });
  }

  res.json({
    kpis: {
      total_trips: tripStats.total_trips,
      active_trips: tripStats.active_trips,
      total_km: tripStats.total_km,
      total_revenue: totalRevenue,
      pending_receivables: pendingReceivables,
      net_profit: netProfit,
      margin_pct: totalRevenue > 0 ? Number(((netProfit / totalRevenue) * 100).toFixed(1)) : 0,
      ...fleetCounts
    },
    doc_alerts: docAlerts,
    smart_alerts: smartAlerts,
    recent_trips: recentTrips,
    top_routes: topRoutes
  });
});

export default router;
